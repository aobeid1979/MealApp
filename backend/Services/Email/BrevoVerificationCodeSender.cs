using System.Net.Http.Json;
using Microsoft.Extensions.Options;

namespace MealApp.Services.Email;

public sealed class BrevoVerificationCodeSender(
    HttpClient client,
    IOptions<BrevoEmailOptions> options) : IVerificationCodeSender
{
    public async Task SendAsync(string email, string code, CancellationToken cancellationToken = default)
    {
        var settings = options.Value;
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", settings.ApiKey);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = settings.SenderName, email = settings.SenderEmail },
            to = new[] { new { email } },
            subject = "Your MealApp verification code",
            textContent = $"Your MealApp verification code is: {code}\n\nEnter this code in MealApp to verify your email. If you did not request this, you can ignore this email."
        });

        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            // Do not include provider response bodies, credentials or verification codes in logs.
            throw new HttpRequestException(
                $"Brevo rejected the verification email (HTTP {(int)response.StatusCode}). Check Brevo sender status, API permissions and sending quota.",
                null, response.StatusCode);
        }
    }
}
