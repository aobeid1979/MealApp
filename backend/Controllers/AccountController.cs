using System.Security.Claims;
using System.Text;
using MealApp.Data;
using MealApp.DTOs;
using MealApp.Models;
using MealApp.Services.Email;
using MealApp.Services.AgentActions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;

namespace MealApp.Controllers;

[ApiController, Authorize, Route("api/account")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class AccountController(UserManager<ApplicationUser> users, ApplicationDbContext db,
    IAccountEmailSender sender, IPendingActionStore pendingActions, IConfiguration configuration, IWebHostEnvironment environment,
    ILogger<AccountController> logger) : ApiControllerBase
{
    private Task<ApplicationUser?> CurrentUser() => users.FindByIdAsync(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private async Task<object> Profile(ApplicationUser user) => new
    {
        user.FirstName, user.LastName, user.Name, user.Email, user.EmailConfirmed,
        Role = (await users.GetRolesAsync(user)).FirstOrDefault(),
        Preferences = new { user.DefaultServings, user.HideCompletedShoppingItems }
    };

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var user = await CurrentUser();
        return user is null ? Unauthorized() : Ok(await Profile(user));
    }

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(UpdateProfileDto dto)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized();
        if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName))
            return BadRequest("First and last name are required.");
        user.FirstName = dto.FirstName.Trim();
        user.LastName = dto.LastName.Trim();
        user.Name = $"{user.FirstName} {user.LastName}";
        var result = await users.UpdateAsync(user);
        return result.Succeeded ? Ok(await Profile(user)) : BadRequest("Profile could not be saved. Please reload and try again.");
    }

    [HttpPut("preferences")]
    public async Task<IActionResult> Preferences(UpdatePreferencesDto dto)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized();
        user.DefaultServings = dto.DefaultServings;
        user.HideCompletedShoppingItems = dto.HideCompletedShoppingItems;
        var result = await users.UpdateAsync(user);
        return result.Succeeded ? Ok(await Profile(user)) : BadRequest("Preferences could not be saved. Please reload and try again.");
    }

    [HttpPost("email"), EnableRateLimiting("password")]
    public async Task<IActionResult> RequestEmail(ChangeEmailRequestDto dto)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized();
        if (!await users.CheckPasswordAsync(user, dto.CurrentPassword)) return BadRequest("The current password is incorrect.");
        var email = dto.NewEmail.Trim();
        if (users.NormalizeEmail(email) == user.NormalizedEmail) return BadRequest("Enter a different email address.");
        if (await users.FindByEmailAsync(email) is not null || await users.FindByNameAsync(email) is not null)
            return BadRequest("This email address cannot be used.");
        try
        {
            var baseUrl = configuration["PasswordRecovery:FrontendBaseUrl"] ?? (environment.IsDevelopment() ? "http://localhost:3000" : null);
            if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var origin)
                || (origin.Scheme != "https" && !(environment.IsDevelopment() && origin.Scheme == "http"))
                || !string.IsNullOrEmpty(origin.UserInfo) || !string.IsNullOrEmpty(origin.Query) || !string.IsNullOrEmpty(origin.Fragment))
                throw new InvalidOperationException("Configure the trusted frontend URL.");
            var token = await users.GenerateUserTokenAsync(user, TokenOptions.DefaultProvider, "AccountEmailChange:" + email);
            var encoded = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
            var url = $"{origin.AbsoluteUri.TrimEnd('/')}/confirm-email-change#email={Uri.EscapeDataString(email)}&token={encoded}";
            await sender.SendAsync(email, url, HttpContext.RequestAborted);
            return Ok(new { Message = "Check your new email for a confirmation link. Your current email remains active until you confirm." });
        }
        catch (OperationCanceledException) when (HttpContext.RequestAborted.IsCancellationRequested) { throw; }
        catch (Exception exception) when (exception is HttpRequestException or InvalidOperationException or OperationCanceledException)
        {
            logger.LogError("Email change delivery failed ({ErrorType}, HTTP {StatusCode}).", exception.GetType().Name, (exception as HttpRequestException)?.StatusCode);
            return StatusCode(503, new ApiResponse { StatusCode = 503, IsSuccess = false, ErrorMessages = ["The confirmation email could not be sent. Please try again later."] });
        }
    }

    [HttpPost("email/confirm"), EnableRateLimiting("password")]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailChangeDto dto)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized();
        var email = dto.NewEmail.Trim();
        const string invalid = "This confirmation link is invalid or expired. Request another link from Profile.";
        string token;
        try { token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(dto.Token)); }
        catch (FormatException) { return BadRequest(invalid); }
        if (!await users.VerifyUserTokenAsync(user, TokenOptions.DefaultProvider, "AccountEmailChange:" + email, token)) return BadRequest(invalid);
        var existing = await users.FindByEmailAsync(email);
        var existingName = await users.FindByNameAsync(email);
        if ((existing is not null && existing.Id != user.Id) || (existingName is not null && existingName.Id != user.Id))
            return BadRequest("This email address cannot be used.");
        // Save the email, login name and revocation stamp together in one Identity update.
        user.Email = email;
        user.UserName = email;
        user.EmailConfirmed = true;
        user.SecurityStamp = Guid.NewGuid().ToString();
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded) return BadRequest("Email could not be changed. Please request another link.");
        return Ok(new { Message = "Email updated. Sign in again using your new email address." });
    }

    [HttpDelete, EnableRateLimiting("password")]
    public async Task<IActionResult> Delete(DeleteAccountDto dto)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized();
        if (dto.Confirmation != "DELETE") return BadRequest("Type DELETE to confirm account deletion.");
        if (!await users.CheckPasswordAsync(user, dto.CurrentPassword)) return BadRequest("The current password is incorrect.");
        await using var transaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, HttpContext.RequestAborted) : null;
        if (await users.IsInRoleAsync(user, "Admin") && (await users.GetUsersInRoleAsync("Admin")).Count <= 1)
            return BadRequest("The last administrator account cannot be deleted. Assign another administrator first.");
        // Load dependents so both relational and test stores apply the configured cascades.
        await db.MealPlans.Where(x => x.UserId == user.Id).LoadAsync();
        await db.FavoriteRecipes.Where(x => x.UserId == user.Id).LoadAsync();
        await db.ShoppingLists.Where(x => x.UserId == user.Id).Include(x => x.Items).LoadAsync();
        await db.AgentConversations.Where(x => x.UserId == user.Id).Include(x => x.Messages).Include(x => x.Turns).AsSplitQuery().LoadAsync();
        var result = await users.DeleteAsync(user);
        if (result.Succeeded)
        {
            if (transaction is not null) await transaction.CommitAsync(HttpContext.RequestAborted);
            pendingActions.RemoveForUser(user.Id);
        }
        return result.Succeeded ? Ok(new { Message = "Your account and saved account data have been deleted." })
            : BadRequest("Account could not be deleted. Please try again.");
    }
}
