using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MealApp.Models;
using MealApp.Services.Email;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MealApp.Tests;

public class SupportDeliveryTests
{
    [Fact]
    public async Task SignedInSubmission_UsesAccountContactInsteadOfGuestFields()
    {
        var sender = new RecordingSender();
        await using var baseFactory = new MealAppApiFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ISupportEmailSender>();
            services.AddSingleton<ISupportEmailSender>(sender);
        }));
        using var client = factory.CreateClient();
        var user = new ApplicationUser { UserName = "owner@example.com", Email = "owner@example.com", Name = "Owner", EmailConfirmed = true };
        using (var scope = factory.Services.CreateScope())
        {
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            Assert.True((await manager.CreateAsync(user, "Pass123$")).Succeeded);
        }
        using var login = await client.PostAsJsonAsync("/api/auth/login", new { email = user.Email, password = "Pass123$" });
        login.EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await login.Content.ReadAsStringAsync());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", json.RootElement.GetProperty("result").GetProperty("token").GetString());
        using var form = Form("spoof@example.com", "spoof-phone");
        using var response = await client.PostAsync("/api/support", form);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(user.Email, sender.Message!.Email);
        Assert.Equal(user.Id, sender.Message.UserId);
        Assert.Equal(user.Name, sender.Message.Name);
        Assert.Null(sender.Message.Phone);
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    public async Task BrevoRejection_ThrowsWithoutIncludingPrivateResponse(HttpStatusCode status)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Brevo:ApiKey"] = "test-key", ["Brevo:SenderEmail"] = "sender@example.com"
        }).Build();
        using var client = new HttpClient(new Handler(_ => Task.FromResult(new HttpResponseMessage(status)
        {
            Content = new StringContent("private-response")
        })));
        var error = await Assert.ThrowsAsync<HttpRequestException>(() => new BrevoSupportEmailSender(client, config)
            .SendAsync(new("Help", "My issue", null, "guest@example.com", null, null, null)));
        Assert.Equal(status, error.StatusCode);
        Assert.DoesNotContain("private-response", error.Message);
    }

    [Theory]
    [InlineData("guest@example.com", null)]
    [InlineData(null, "+46700000000")]
    public async Task ValidSubmission_IsDelivered(string? email, string? phone)
    {
        var sender = new RecordingSender();
        await using var baseFactory = new MealAppApiFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ISupportEmailSender>();
            services.AddSingleton<ISupportEmailSender>(sender);
        }));
        using var client = factory.CreateClient();
        using var form = Form(email, phone);
        using var response = await client.PostAsync("/api/support", form);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("isSuccess").GetBoolean());
        Assert.Equal(email, sender.Message!.Email);
        Assert.Equal(phone, sender.Message.Phone);
        Assert.Equal("Help", sender.Message.Title);
        Assert.Equal("My issue", sender.Message.Description);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ProviderFailure_DoesNotReturnSuccess(bool timeout)
    {
        var sender = new RecordingSender { Error = timeout ? new TaskCanceledException() : new HttpRequestException("provider failure") };
        await using var baseFactory = new MealAppApiFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ISupportEmailSender>();
            services.AddSingleton<ISupportEmailSender>(sender);
        }));
        using var client = factory.CreateClient();
        using var form = Form("guest@example.com", null);
        using var response = await client.PostAsync("/api/support", form);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
        Assert.DoesNotContain("provider failure", json.RootElement.ToString());
    }

    [Theory]
    [InlineData(".png", "guest@example.com", "support@example.com")]
    [InlineData(".webp", null, null)]
    public async Task BrevoPayload_HasCorrectRoutingAndAttachment(string extension, string? email, string? recipient)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Brevo:ApiKey"] = "test-key", ["Brevo:SenderEmail"] = "sender@example.com",
            ["Support:RecipientEmail"] = recipient
        }).Build();
        byte[] imageBytes = [1, 2, 3, 4];
        using var imageStream = new MemoryStream(imageBytes);
        var file = new FormFile(imageStream, 0, imageBytes.Length, "image", "untrusted" + extension);
        using var client = new HttpClient(new Handler(async request =>
        {
            Assert.Equal("https://api.brevo.com/v3/smtp/email", request.RequestUri!.AbsoluteUri);
            Assert.Equal("test-key", Assert.Single(request.Headers.GetValues("api-key")));
            using var json = JsonDocument.Parse(await request.Content!.ReadAsStringAsync());
            var body = json.RootElement;
            Assert.Equal(recipient ?? "sender@example.com", body.GetProperty("to")[0].GetProperty("email").GetString());
            Assert.Equal("sender@example.com", body.GetProperty("sender").GetProperty("email").GetString());
            Assert.Equal(email is not null, body.TryGetProperty("replyTo", out var replyTo));
            if (email is not null) Assert.Equal(email, replyTo.GetProperty("email").GetString());
            var attachment = body.GetProperty("attachment")[0];
            var bytes = Convert.FromBase64String(attachment.GetProperty("content").GetString()!);
            if (extension == ".webp")
            {
                Assert.Equal("screenshot.zip", attachment.GetProperty("name").GetString());
                using var archive = new ZipArchive(new MemoryStream(bytes));
                var entry = Assert.Single(archive.Entries);
                Assert.Equal("screenshot.webp", entry.Name);
                using var extracted = new MemoryStream();
                using var stream = entry.Open();
                await stream.CopyToAsync(extracted);
                Assert.Equal(imageBytes, extracted.ToArray());
            }
            else Assert.Equal(imageBytes, bytes);
            return new HttpResponseMessage(HttpStatusCode.Created);
        }));
        await new BrevoSupportEmailSender(client, config).SendAsync(new("Help", "My issue", "Guest", email, "123", null, file));
    }

    private static MultipartFormDataContent Form(string? email, string? phone)
    {
        var form = new MultipartFormDataContent { { new StringContent(" Help "), "title" }, { new StringContent("My issue"), "description" } };
        if (email is not null) form.Add(new StringContent(email), "email");
        if (phone is not null) form.Add(new StringContent(phone), "phone");
        return form;
    }

    private sealed class RecordingSender : ISupportEmailSender
    {
        public SupportEmail? Message { get; private set; }
        public Exception? Error { get; init; }
        public Task SendAsync(SupportEmail message, CancellationToken cancellationToken = default)
        {
            Message = message;
            return Error is null ? Task.CompletedTask : Task.FromException(Error);
        }
    }

    private sealed class Handler(Func<HttpRequestMessage, Task<HttpResponseMessage>> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) => respond(request);
    }
}
