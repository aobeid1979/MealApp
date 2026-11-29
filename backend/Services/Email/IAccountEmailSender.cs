namespace MealApp.Services.Email;

public interface IAccountEmailSender
{
    Task SendAsync(string email, string confirmationUrl, CancellationToken cancellationToken = default);
}
