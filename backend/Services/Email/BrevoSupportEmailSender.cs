using System.IO.Compression;
using System.Net.Http.Json;
using System.Net.Mail;

namespace MealApp.Services.Email;

public sealed class BrevoSupportEmailSender(HttpClient client, IConfiguration configuration) : ISupportEmailSender
{
    public async Task SendAsync(SupportEmail message, CancellationToken cancellationToken = default)
    {
        var apiKey = configuration["Brevo:ApiKey"];
        var sender = configuration["Brevo:SenderEmail"];
        var recipient = configuration["Support:RecipientEmail"] ?? sender;
        if (string.IsNullOrWhiteSpace(apiKey) || !IsEmail(sender) || !IsEmail(recipient))
            throw new InvalidOperationException("Configure Brevo:ApiKey, Brevo:SenderEmail and optionally Support:RecipientEmail for support delivery.");

        var payload = new Dictionary<string, object>
        {
            ["sender"] = new { name = configuration["Brevo:SenderName"] ?? "MealApp", email = sender },
            ["to"] = new[] { new { email = recipient } },
            ["subject"] = "MealApp support: " + message.Title.Replace('\r', ' ').Replace('\n', ' '),
            ["textContent"] = $"Name: {message.Name}\nEmail: {message.Email}\nPhone: {message.Phone}\nAccount: {message.UserId ?? "Guest"}\n\n{message.Title}\n\n{message.Description}"
        };
        if (IsEmail(message.Email))
            payload["replyTo"] = new { email = message.Email };

        if (message.Image is not null)
        {
            var extension = Path.GetExtension(message.Image.FileName).ToLowerInvariant();
            var attachmentName = "screenshot" + extension;
            using var data = new MemoryStream();
            // Brevo supports ZIP attachments but does not list WEBP as a supported attachment type.
            if (extension == ".webp")
            {
                using (var archive = new ZipArchive(data, ZipArchiveMode.Create, leaveOpen: true))
                {
                    await using var entry = archive.CreateEntry(attachmentName).Open();
                    await message.Image.CopyToAsync(entry, cancellationToken);
                }
                attachmentName = "screenshot.zip";
            }
            else
            {
                await message.Image.CopyToAsync(data, cancellationToken);
            }
            payload["attachment"] = new[] { new { name = attachmentName, content = Convert.ToBase64String(data.ToArray()) } };
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(payload);
        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"Brevo rejected support delivery (HTTP {(int)response.StatusCode}).", null, response.StatusCode);
    }

    private static bool IsEmail(string? value) => !string.IsNullOrWhiteSpace(value)
        && MailAddress.TryCreate(value, out var address) && address.Address == value;
}
