using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using MealApp.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace MealApp.Tests;

public class LoginProtectionTests
{
    private const string Email = "login-owner@example.com";
    private const string Password = "Pass123$";

    [Theory]
    [InlineData("User")]
    [InlineData("Admin")]
    public async Task FifthFailureLocksAccount_RejectsCorrectPassword_UsesGenericResponse(string role)
    {
        await using var factory = new MealAppApiFactory();
        using var client = factory.CreateClient();
        await Seed(factory.Services, role);
        string? failure = null;
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            var response = await Login(client, "WrongPass123$");
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            failure = await response.Content.ReadAsStringAsync();
            using var scope = factory.Services.CreateScope();
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = (await manager.FindByEmailAsync(Email))!;
            Assert.Equal(attempt == 5, await manager.IsLockedOutAsync(user));
            if (attempt < 5) Assert.Equal(attempt, user.AccessFailedCount);
        }
        using (var scope = factory.Services.CreateScope())
        {
            var user = (await scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>().FindByEmailAsync(Email))!;
            Assert.InRange(user.LockoutEnd!.Value - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(4), TimeSpan.FromMinutes(5));
        }
        var locked = await Login(client, Password);
        var unknown = await client.PostAsJsonAsync("/api/auth/login", new { email = "unknown@example.com", password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
        Assert.Equal(failure, await locked.Content.ReadAsStringAsync());
        Assert.Equal(failure, await unknown.Content.ReadAsStringAsync());
        using var json = JsonDocument.Parse(failure!);
        Assert.Equal(JsonValueKind.Null, json.RootElement.GetProperty("result").ValueKind);
    }

    [Fact]
    public async Task SuccessfulLoginResetsFailures_AndDoesNotCreateCookie()
    {
        await using var factory = new MealAppApiFactory();
        using var client = factory.CreateClient();
        await Seed(factory.Services);
        for (var i = 0; i < 4; i++) Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "Wrong123$")).StatusCode);
        var success = await Login(client, Password);
        Assert.Equal(HttpStatusCode.OK, success.StatusCode);
        Assert.False(success.Headers.Contains("Set-Cookie"));
        using (var scope = factory.Services.CreateScope())
        {
            var user = (await scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>().FindByEmailAsync(Email))!;
            Assert.Equal(0, user.AccessFailedCount);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "Wrong123$")).StatusCode);
        using var check = factory.Services.CreateScope();
        Assert.Equal(1, (await check.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>().FindByEmailAsync(Email))!.AccessFailedCount);
    }

    [Fact]
    public async Task ExpiredLockoutAllowsLoginAgain()
    {
        await using var factory = new MealAppApiFactory();
        using var client = factory.CreateClient();
        await Seed(factory.Services);
        for (var i = 0; i < 5; i++) await Login(client, "Wrong123$");
        using (var scope = factory.Services.CreateScope())
        {
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = (await manager.FindByEmailAsync(Email))!;
            Assert.True((await manager.SetLockoutEndDateAsync(user, DateTimeOffset.UtcNow.AddSeconds(-1))).Succeeded);
        }
        Assert.Equal(HttpStatusCode.OK, (await Login(client, Password)).StatusCode);
    }

    [Fact]
    public async Task LoginSharesVerificationLockout_AndDoesNotIssueVerificationRedirectWhileLocked()
    {
        await using var baseFactory = new MealAppApiFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?> { ["EmailVerification:Enabled"] = "true" })));
        using var client = factory.CreateClient();
        await Seed(factory.Services, confirmed: false);
        string wrongCode;
        using (var scope = factory.Services.CreateScope())
        {
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = (await manager.FindByEmailAsync(Email))!;
            var validCode = await manager.GenerateUserTokenAsync(user, TokenOptions.DefaultEmailProvider, "VerifyEmail");
            wrongCode = validCode == "000000" ? "111111" : "000000";
        }
        for (var i = 0; i < 4; i++)
            Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/auth/verify-email", new { email = Email, code = wrongCode })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "Wrong123$")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, Password)).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await client.PostAsJsonAsync("/api/auth/verify-email", new { email = Email, code = "123456" })).StatusCode);
    }

    [Fact]
    public async Task UnverifiedAccountWithCorrectPasswordStillRequiresVerification()
    {
        await using var baseFactory = new MealAppApiFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?> { ["EmailVerification:Enabled"] = "true" })));
        using var client = factory.CreateClient();
        await Seed(factory.Services, confirmed: false);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "Wrong123$")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Login(client, Password)).StatusCode);
        using var scope = factory.Services.CreateScope();
        Assert.Equal(0, (await scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>().FindByEmailAsync(Email))!.AccessFailedCount);
    }

    [Fact]
    public async Task LoginRateLimitIncludesUnknownEmails_AndDoesNotConsumeRecoveryQuota()
    {
        await using var factory = new MealAppApiFactory();
        using var client = factory.CreateClient();
        for (var i = 0; i < 10; i++) Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, Password)).StatusCode);
        var limited = await Login(client, Password);
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.Contains("wait a minute", await limited.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email })).StatusCode);
    }

    private static Task<HttpResponseMessage> Login(HttpClient client, string password) => client.PostAsJsonAsync("/api/auth/login", new { email = Email, password });

    private static async Task Seed(IServiceProvider services, string role = "User", bool confirmed = true)
    {
        using var scope = services.CreateScope();
        var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser { UserName = Email, Email = Email, Name = "Login Test", EmailConfirmed = confirmed };
        Assert.True((await manager.CreateAsync(user, Password)).Succeeded);
        Assert.True(user.LockoutEnabled);
        Assert.True((await manager.AddToRoleAsync(user, role)).Succeeded);
    }
}
