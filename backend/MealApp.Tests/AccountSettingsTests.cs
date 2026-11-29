using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MealApp.Data;
using MealApp.Models;
using MealApp.Services.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MealApp.Tests;

public class AccountSettingsTests
{
    private const string Password = "OldPass123$";
    private const string Email = "owner@example.com";

    [Fact]
    public async Task ProfileAndPreferences_ArePersistedAndOwnedByAuthenticatedUser()
    {
        await using var factory = new AccountFactory();
        using var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/account")).StatusCode);
        await Seed(factory, Email);
        await Seed(factory, "other@example.com");
        await Login(client, Email);
        (await client.PutAsJsonAsync("/api/account/profile", new { firstName = " New ", lastName = " Name ", email = "other@example.com", role = "Admin" })).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync("/api/account/preferences", new { defaultServings = 4, hideCompletedShoppingItems = true })).EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await (await client.GetAsync("/api/account")).Content.ReadAsStringAsync());
        var account = json.RootElement.GetProperty("result");
        Assert.Equal("New Name", account.GetProperty("name").GetString());
        Assert.Equal(Email, account.GetProperty("email").GetString());
        Assert.Equal("User", account.GetProperty("role").GetString());
        Assert.Equal(4, account.GetProperty("preferences").GetProperty("defaultServings").GetInt32());
        Assert.True(account.GetProperty("preferences").GetProperty("hideCompletedShoppingItems").GetBoolean());
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal("Original User", (await db.Users.SingleAsync(x => x.Email == "other@example.com")).Name);
        Assert.Equal(4, (await db.Users.SingleAsync(x => x.Email == Email)).DefaultServings);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync("/api/account/preferences", new { defaultServings = 0 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync("/api/account/profile", new { firstName = " ", lastName = "Name" })).StatusCode);
    }

    [Fact]
    public async Task EmailChange_RequiresPasswordAndConfirmation_UpdatesLoginAndRevokesSessions()
    {
        await using var factory = new AccountFactory();
        using var client = factory.CreateClient();
        await Seed(factory, Email);
        await Login(client, Email);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/email", new { newEmail = "new@example.com", currentPassword = "wrong" })).StatusCode);
        var token = await RequestEmail(client, factory, "new@example.com");
        using (var scope = factory.Services.CreateScope())
            Assert.Equal(Email, (await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users.SingleAsync()).Email);
        (await client.PostAsJsonAsync("/api/account/email/confirm", new { newEmail = "new@example.com", token })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/account")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login", new { email = Email, password = Password })).StatusCode);
        await Login(client, "new@example.com");
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/email/confirm", new { newEmail = "new@example.com", token })).StatusCode);
        using var json = JsonDocument.Parse(await (await client.GetAsync("/api/account")).Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("result").GetProperty("emailConfirmed").GetBoolean());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task EmailToken_CannotBeUsedByAnotherUserOrAfterExpiry(bool expired)
    {
        await using var factory = new AccountFactory(expired);
        using var client = factory.CreateClient();
        await Seed(factory, Email);
        await Seed(factory, "other@example.com");
        await Login(client, Email);
        var token = await RequestEmail(client, factory, "new@example.com");
        if (!expired) await Login(client, "other@example.com");
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/email/confirm", new { newEmail = "new@example.com", token })).StatusCode);
        using var scope = factory.Services.CreateScope();
        Assert.False(await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users.AnyAsync(x => x.Email == "new@example.com"));
    }

    [Fact]
    public async Task EmailChange_RejectsDuplicateAddressAndFailedDelivery()
    {
        await using var factory = new AccountFactory();
        using var client = factory.CreateClient();
        await Seed(factory, Email);
        await Seed(factory, "taken@example.com");
        await Login(client, Email);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/email", new { newEmail = "taken@example.com", currentPassword = Password })).StatusCode);
        var token = await RequestEmail(client, factory, "new@example.com");
        await Seed(factory, "new@example.com");
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/email/confirm", new { newEmail = "new@example.com", token })).StatusCode);
        factory.Sender.Fail = true;
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.PostAsJsonAsync("/api/account/email", new { newEmail = "another@example.com", currentPassword = Password })).StatusCode);
        using var scope = factory.Services.CreateScope();
        Assert.True(await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users.AnyAsync(x => x.Email == Email));
    }

    [Fact]
    public async Task DeleteAccount_RequiresConfirmationAndPassword_DeletesOnlyOwnedData()
    {
        await using var factory = new AccountFactory();
        using var client = factory.CreateClient();
        var owner = await Seed(factory, Email);
        var other = await Seed(factory, "other@example.com");
        await Login(client, Email);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            foreach (var id in new[] { owner, other })
            {
                db.MealPlans.Add(new MealPlan { UserId = id, RecipeId = 1, Servings = 2 });
                db.FavoriteRecipes.Add(new FavoriteRecipe { UserId = id, RecipeId = 1 });
                db.ShoppingLists.Add(new ShoppingList { UserId = id, Name = "List", Items = [new ShoppingListItem { CustomName = "Test" }] });
                db.AgentConversations.Add(new AgentConversation { UserId = id,
                    Messages = [new AgentMessage { Content = "Private message", Sequence = 1 }],
                    Turns = [new AgentConversationTurn { MessageHash = "test" }] });
            }
            await db.SaveChangesAsync();
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await Delete(client, Password, "NO")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Delete(client, "wrong", "DELETE")).StatusCode);
        (await Delete(client, Password, "DELETE")).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/account")).StatusCode);
        using var check = factory.Services.CreateScope();
        var context = check.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal(other, (await context.Users.SingleAsync()).Id);
        Assert.Equal(other, (await context.MealPlans.SingleAsync()).UserId);
        Assert.Equal(other, (await context.FavoriteRecipes.SingleAsync()).UserId);
        Assert.Equal(other, (await context.ShoppingLists.SingleAsync()).UserId);
        Assert.Single(await context.ShoppingListItems.ToListAsync());
        Assert.Equal(other, (await context.AgentConversations.SingleAsync()).UserId);
        Assert.Single(await context.AgentMessages.ToListAsync());
        Assert.Single(await context.AgentConversationTurns.ToListAsync());
    }

    [Fact]
    public async Task LastAdministrator_CannotDeleteTheirAccount()
    {
        await using var factory = new AccountFactory();
        using var client = factory.CreateClient();
        await Seed(factory, Email, "Admin");
        await Login(client, Email);
        Assert.Equal(HttpStatusCode.BadRequest, (await Delete(client, Password, "DELETE")).StatusCode);
    }

    private static Task<HttpResponseMessage> Delete(HttpClient client, string password, string confirmation) => client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        { Content = JsonContent.Create(new { currentPassword = password, confirmation }) });

    private static async Task<string> Seed(AccountFactory factory, string email, string role = "User")
    {
        using var scope = factory.Services.CreateScope();
        var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser { UserName = email, Email = email, FirstName = "Original", LastName = "User", Name = "Original User", EmailConfirmed = true };
        Assert.True((await manager.CreateAsync(user, Password)).Succeeded);
        Assert.True((await manager.AddToRoleAsync(user, role)).Succeeded);
        return user.Id;
    }

    private static async Task Login(HttpClient client, string email)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password = Password });
        response.EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", json.RootElement.GetProperty("result").GetProperty("token").GetString());
    }

    private static async Task<string> RequestEmail(HttpClient client, AccountFactory factory, string email)
    {
        (await client.PostAsJsonAsync("/api/account/email", new { newEmail = email, currentPassword = Password })).EnsureSuccessStatusCode();
        Assert.Equal(email, factory.Sender.Email);
        var link = new Uri(factory.Sender.Link!);
        Assert.Equal("mealapp.example", link.Host);
        return QueryHelpers.ParseQuery(link.Fragment.TrimStart('#'))["token"].ToString();
    }

    private sealed class AccountFactory(bool expired = false) : MealAppApiFactory
    {
        public RecordingSender Sender { get; } = new();
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?> { ["PasswordRecovery:FrontendBaseUrl"] = "https://mealapp.example" }));
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IAccountEmailSender>(); services.AddSingleton<IAccountEmailSender>(Sender);
                if (expired) services.PostConfigure<DataProtectionTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromSeconds(-1));
            });
        }
    }
    private sealed class RecordingSender : IAccountEmailSender
    {
        public string? Email { get; private set; }
        public string? Link { get; private set; }
        public bool Fail { get; set; }
        public Task SendAsync(string email, string confirmationUrl, CancellationToken cancellationToken = default)
        {
            if (Fail) throw new HttpRequestException("private error");
            Email = email; Link = confirmationUrl; return Task.CompletedTask;
        }
    }
}
