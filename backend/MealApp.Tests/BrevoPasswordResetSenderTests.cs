using System.Net;
using System.Text.Json;
using MealApp.Services.Email;
using Microsoft.Extensions.Configuration;

namespace MealApp.Tests;

public class BrevoPasswordResetSenderTests
{
    [Theory]
    [InlineData(HttpStatusCode.Created)]
    [InlineData(HttpStatusCode.Unauthorized)]
    public async Task SendsRecoveryLinkAndReportsProviderRejectionSafely(HttpStatusCode status)
    {
        const string link = "https://mealapp.example/reset-password#email=user%40example.com&token=private-token";
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Brevo:ApiKey"] = "test-key", ["Brevo:SenderEmail"] = "sender@example.com"
        }).Build();
        using var client = new HttpClient(new Handler(async request =>
        {
            Assert.Equal("https://api.brevo.com/v3/smtp/email", request.RequestUri!.AbsoluteUri);
            Assert.Equal("test-key", Assert.Single(request.Headers.GetValues("api-key")));
            using var json = JsonDocument.Parse(await request.Content!.ReadAsStringAsync());
            Assert.Equal("sender@example.com", json.RootElement.GetProperty("sender").GetProperty("email").GetString());
            Assert.Equal("user@example.com", json.RootElement.GetProperty("to")[0].GetProperty("email").GetString());
            Assert.Contains(link, json.RootElement.GetProperty("textContent").GetString());
            return new HttpResponseMessage(status) { Content = new StringContent("private-provider-response") };
        }));
        var sender = new BrevoPasswordResetSender(client, configuration);
        if (status == HttpStatusCode.Created) await sender.SendAsync("user@example.com", link);
        else
        {
            var error = await Assert.ThrowsAsync<HttpRequestException>(() => sender.SendAsync("user@example.com", link));
            Assert.Equal(status, error.StatusCode);
            Assert.DoesNotContain("private-", error.Message);
        }
    }

    private sealed class Handler(Func<HttpRequestMessage, Task<HttpResponseMessage>> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) => respond(request);
    }
}
