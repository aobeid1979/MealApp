using System.Net.Http.Json;
using System.Net.Mail;

namespace MealApp.Services.Email;

public sealed class BrevoAccountEmailSender(HttpClient client, IConfiguration configuration) : IAccountEmailSender
{
    public async Task SendAsync(string email, string confirmationUrl, CancellationToken cancellationToken = default)
    {
        var key = configuration["Brevo:ApiKey"];
        var from = configuration["Brevo:SenderEmail"];
        if (string.IsNullOrWhiteSpace(key) || !MailAddress.TryCreate(from, out _))
            throw new InvalidOperationException("Brevo account email delivery is not configured.");
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", key);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = configuration["Brevo:SenderName"] ?? "MealApp", email = from },
            to = new[] { new { email } },
            subject = "Confirm your new MealApp email",
            textContent = $"Confirm this email address for your MealApp account:\n\n{confirmationUrl}\n\nSign in to the account that requested the change first. This link expires in one hour. If you did not request this change, ignore this email. Your existing email will remain unchanged."
        });
        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"Brevo rejected email confirmation (HTTP {(int)response.StatusCode}).", null, response.StatusCode);
    }
}
