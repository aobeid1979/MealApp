using System.Net.Http.Json;
using System.Net.Mail;

namespace MealApp.Services.Email;

public sealed class BrevoPasswordResetSender(HttpClient client, IConfiguration configuration) : IPasswordResetSender
{
    public async Task SendAsync(string email, string resetUrl, CancellationToken cancellationToken = default)
    {
        var apiKey = configuration["Brevo:ApiKey"];
        var sender = configuration["Brevo:SenderEmail"];
        if (string.IsNullOrWhiteSpace(apiKey) || !MailAddress.TryCreate(sender, out _))
            throw new InvalidOperationException("Brevo password recovery is not configured.");

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = configuration["Brevo:SenderName"] ?? "MealApp", email = sender },
            to = new[] { new { email } },
            subject = "Reset your MealApp password",
            textContent = $"Use this link to choose a new MealApp password:\n\n{resetUrl}\n\nThis link expires in one hour and can only be used once. If you did not request this, ignore this email."
        });
        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"Brevo rejected password recovery (HTTP {(int)response.StatusCode}).", null, response.StatusCode);
    }
}
