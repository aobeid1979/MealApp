namespace MealApp.Services.Email;

public interface IPasswordResetSender
{
    Task SendAsync(string email, string resetUrl, CancellationToken cancellationToken = default);
}
