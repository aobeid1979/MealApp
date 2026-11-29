using System.Security.Claims;
using System.Text;
using MealApp.DTOs;
using MealApp.Models;
using MealApp.Services.Email;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.WebUtilities;

namespace MealApp.Controllers;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("password")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class PasswordController(UserManager<ApplicationUser> users, IPasswordResetSender sender,
    IConfiguration configuration, IWebHostEnvironment environment, ILogger<PasswordController> logger) : ApiControllerBase
{
    private const string InvalidLink = "This reset link is invalid or has expired. Request a new link and try again.";

    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordDto dto)
    {
        var user = await users.FindByEmailAsync(dto.Email.Trim());
        if (user is not null)
        {
            try
            {
                // Never derive reset URLs from a caller-controlled Host or Origin header.
                var baseUrl = configuration["PasswordRecovery:FrontendBaseUrl"]
                    ?? (environment.IsDevelopment() ? "http://localhost:3000" : null);
                if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var origin)
                    || (origin.Scheme != "https" && !(environment.IsDevelopment() && origin.Scheme == "http"))
                    || !string.IsNullOrEmpty(origin.UserInfo) || !string.IsNullOrEmpty(origin.Query) || !string.IsNullOrEmpty(origin.Fragment))
                    throw new InvalidOperationException("Configure PasswordRecovery:FrontendBaseUrl with the trusted frontend HTTPS URL.");

                var token = await users.GeneratePasswordResetTokenAsync(user);
                var encoded = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
                // Fragment values are not sent to the frontend server or in Referer headers.
                var url = $"{origin.AbsoluteUri.TrimEnd('/')}/reset-password#email={Uri.EscapeDataString(user.Email!)}&token={encoded}";
                await sender.SendAsync(user.Email!, url, HttpContext.RequestAborted);
            }
            catch (OperationCanceledException) when (HttpContext.RequestAborted.IsCancellationRequested) { throw; }
            catch (Exception exception) when (exception is HttpRequestException or InvalidOperationException or OperationCanceledException)
            {
                logger.LogError("Password reset email failed ({ErrorType}, HTTP {StatusCode}). Check recovery URL and Brevo settings.",
                    exception.GetType().Name, (exception as HttpRequestException)?.StatusCode);
            }
        }
        return Ok(new { Message = "If an account exists for this email, you will receive a password reset link. Check your inbox and spam folder." });
    }

    [AllowAnonymous]
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordDto dto)
    {
        var user = await users.FindByEmailAsync(dto.Email.Trim());
        if (user is null) return BadRequest(InvalidLink);
        string token;
        try { token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(dto.Token)); }
        catch (FormatException) { return BadRequest(InvalidLink); }

        var result = await users.ResetPasswordAsync(user, token, dto.NewPassword);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(error => error.Code == "InvalidToken")) return BadRequest(InvalidLink);
            return BadRequest(new { Message = "Password could not be reset.", Errors = result.Errors.Select(error => error.Description) });
        }
        return Ok(new { Message = "Your password has been reset. Sign in with your new password." });
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordDto dto)
    {
        var user = await users.FindByIdAsync(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (user is null) return Unauthorized();
        var result = await users.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);
        if (!result.Succeeded)
            return BadRequest(new { Message = "Password could not be changed.", Errors = result.Errors.Select(error => error.Description) });
        return Ok(new { Message = "Your password has been changed. Sign in again with your new password." });
    }
}
