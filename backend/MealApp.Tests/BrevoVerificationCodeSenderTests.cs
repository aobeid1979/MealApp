using System.Net;
using System.Text.Json;
using MealApp.Services.Email;
using Microsoft.Extensions.Options;

namespace MealApp.Tests;

public class BrevoVerificationCodeSenderTests
{
    [Fact]
    public async Task SendAsync_SendsCodeToRecipientWithConfiguredSender()
    {
        var handler = new StubHandler(async request =>
        {
            Assert.Equal(HttpMethod.Post, request.Method);
            Assert.Equal("https://api.brevo.com/v3/smtp/email", request.RequestUri!.AbsoluteUri);
            Assert.Equal("test-key", Assert.Single(request.Headers.GetValues("api-key")));
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync());
            Assert.Equal("sender@example.com", body.RootElement.GetProperty("sender").GetProperty("email").GetString());
            Assert.Equal("user@example.com", body.RootElement.GetProperty("to")[0].GetProperty("email").GetString());
            Assert.Contains("123456", body.RootElement.GetProperty("textContent").GetString());
            return new HttpResponseMessage(HttpStatusCode.Created);
        });
        using var client = new HttpClient(handler);
        await CreateSender(client).SendAsync("user@example.com", "123456");
        Assert.True(handler.Called);
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task SendAsync_ReportsFailureWithoutExposingResponseBody(HttpStatusCode status)
    {
        using var client = new HttpClient(new StubHandler(_ => Task.FromResult(
            new HttpResponseMessage(status) { Content = new StringContent("private-provider-response") })));
        var error = await Assert.ThrowsAsync<HttpRequestException>(() =>
            CreateSender(client).SendAsync("user@example.com", "123456"));
        Assert.Equal(status, error.StatusCode);
        Assert.DoesNotContain("private-provider-response", error.Message);
        Assert.DoesNotContain("123456", error.Message);
    }

    private static BrevoVerificationCodeSender CreateSender(HttpClient client) => new(client,
        Options.Create(new BrevoEmailOptions { ApiKey = "test-key", SenderEmail = "sender@example.com" }));

    private sealed class StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> respond) : HttpMessageHandler
    {
        public bool Called { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Called = true;
            return respond(request);
        }
    }
}
