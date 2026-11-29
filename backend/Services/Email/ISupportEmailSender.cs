namespace MealApp.Services.Email;

public record SupportEmail(string Title, string Description, string? Name, string? Email,
    string? Phone, string? UserId, IFormFile? Image);

public interface ISupportEmailSender
{
    Task SendAsync(SupportEmail message, CancellationToken cancellationToken = default);
}
