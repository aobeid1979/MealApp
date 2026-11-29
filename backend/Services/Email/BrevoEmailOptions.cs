using System.ComponentModel.DataAnnotations;

namespace MealApp.Services.Email;

public sealed class BrevoEmailOptions
{
    [Required]
    public string ApiKey { get; set; } = string.Empty;

    [Required, EmailAddress]
    public string SenderEmail { get; set; } = string.Empty;

    [Required]
    public string SenderName { get; set; } = "MealApp";
}
