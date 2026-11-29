using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MealApp.Models;
using MealApp.Services.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MealApp.Tests;

public class PasswordRecoveryTests
{
    private const string Email = "owner@example.com";
    private const string OldPassword = "OldPass123$";
    private const string NewPassword = "NewPass456$";

    [Fact]
    public async Task ForgotPassword_HidesAccountExistenceAndDeliveryFailures()
    {
        await using var factory = new RecoveryFactory();
        using var client = factory.CreateClient();
        await Seed(factory);
        client.DefaultRequestHeaders.Host = "untrusted.example";
        var known = await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email });
        var unknown = await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = "unknown@example.com" });
        Assert.Equal(HttpStatusCode.OK, known.StatusCode);
        Assert.Equal(await known.Content.ReadAsStringAsync(), await unknown.Content.ReadAsStringAsync());
        Assert.Single(factory.Sender.Links);
        Assert.StartsWith("https://mealapp.example/reset-password#", factory.Sender.Links[0]);
        factory.Sender.Fail = true;
        var failed = await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email });
        Assert.Equal(HttpStatusCode.OK, failed.StatusCode);
        Assert.Equal(await known.Content.ReadAsStringAsync(), await failed.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ResetPassword_ChangesCredentialsRevokesSessionsAndCannotBeReused()
    {
        await using var factory = new RecoveryFactory();
        using var client = factory.CreateClient();
        await Seed(factory);
        var session = await Login(client, OldPassword);
        var token = await RequestToken(client, factory);
        var reset = await client.PostAsJsonAsync("/api/auth/reset-password", new { email = Email, token, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        var oldLogin = await client.PostAsJsonAsync("/api/auth/login", new { email = Email, password = OldPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
        Assert.NotEmpty(await Login(client, NewPassword));
        var replay = await client.PostAsJsonAsync("/api/auth/reset-password", new { email = Email, token, newPassword = "Another123$" });
        Assert.Equal(HttpStatusCode.BadRequest, replay.StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session);
        var stale = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = NewPassword, newPassword = "Another123$" });
        Assert.Equal(HttpStatusCode.Unauthorized, stale.StatusCode);
    }

    [Fact]
    public async Task ResetPassword_RejectsMalformedWrongAccountAndWeakPasswords()
    {
        await using var factory = new RecoveryFactory();
        using var client = factory.CreateClient();
        await Seed(factory);
        await Seed(factory, "other@example.com");
        var token = await RequestToken(client, factory);
        foreach (var body in new[]
        {
            new { email = Email, token = "not-a-token!", newPassword = NewPassword },
            new { email = "other@example.com", token, newPassword = NewPassword },
            new { email = Email, token, newPassword = "weakpass" }
        })
        {
            var response = await client.PostAsJsonAsync("/api/auth/reset-password", body);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }
        Assert.NotEmpty(await Login(client, OldPassword));
    }

    [Fact]
    public async Task ResetPassword_RejectsExpiredToken()
    {
        await using var factory = new RecoveryFactory(expired: true);
        using var client = factory.CreateClient();
        await Seed(factory);
        var token = await RequestToken(client, factory);
        var response = await client.PostAsJsonAsync("/api/auth/reset-password", new { email = Email, token, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("expired", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ChangePassword_RequiresAuthenticationAndCurrentPassword_RevokesOldSession()
    {
        await using var factory = new RecoveryFactory();
        using var client = factory.CreateClient();
        await Seed(factory);
        var anonymous = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = OldPassword, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        var session = await Login(client, OldPassword);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session);
        var wrong = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = "wrong", newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        var weak = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = OldPassword, newPassword = "weakpass" });
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        var success = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = OldPassword, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.OK, success.StatusCode);
        var stale = await client.PostAsJsonAsync("/api/auth/change-password", new { currentPassword = NewPassword, newPassword = "Another123$" });
        Assert.Equal(HttpStatusCode.Unauthorized, stale.StatusCode);
        client.DefaultRequestHeaders.Authorization = null;
        Assert.NotEmpty(await Login(client, NewPassword));
    }

    [Fact]
    public async Task ForgotPassword_RateLimitsRepeatedRequests()
    {
        await using var factory = new RecoveryFactory();
        using var client = factory.CreateClient();
        for (var attempt = 0; attempt < 5; attempt++)
            Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email })).StatusCode);
        var limited = await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email });
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.Contains("wait a minute", await limited.Content.ReadAsStringAsync());
    }

    private static async Task Seed(RecoveryFactory factory, string email = Email)
    {
        using var scope = factory.Services.CreateScope();
        var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        Assert.True((await manager.CreateAsync(new ApplicationUser { UserName = email, Email = email, Name = "Owner", EmailConfirmed = true }, OldPassword)).Succeeded);
    }

    private static async Task<string> Login(HttpClient client, string password)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = Email, password });
        response.EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("result").GetProperty("token").GetString()!;
    }

    private static async Task<string> RequestToken(HttpClient client, RecoveryFactory factory)
    {
        (await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = Email })).EnsureSuccessStatusCode();
        var link = new Uri(factory.Sender.Links.Last());
        return QueryHelpers.ParseQuery(link.Fragment.TrimStart('#'))["token"].ToString();
    }

    private sealed class RecoveryFactory(bool expired = false) : MealAppApiFactory
    {
        public RecordingSender Sender { get; } = new();
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["PasswordRecovery:FrontendBaseUrl"] = "https://mealapp.example"
            }));
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IPasswordResetSender>();
                services.AddSingleton<IPasswordResetSender>(Sender);
                if (expired) services.PostConfigure<DataProtectionTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromSeconds(-1));
            });
        }
    }

    private sealed class RecordingSender : IPasswordResetSender
    {
        public List<string> Links { get; } = [];
        public bool Fail { get; set; }
        public Task SendAsync(string email, string resetUrl, CancellationToken cancellationToken = default)
        {
            if (Fail) throw new HttpRequestException("private failure");
            Assert.Equal(Email, email);
            Links.Add(resetUrl);
            return Task.CompletedTask;
        }
    }
}
