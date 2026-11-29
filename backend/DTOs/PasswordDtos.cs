using System.ComponentModel.DataAnnotations;

namespace MealApp.DTOs;

public class ForgotPasswordDto
{
    [Required, EmailAddress, StringLength(254)]
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordDto : ForgotPasswordDto
{
    [Required, StringLength(4096)]
    public string Token { get; set; } = string.Empty;

    [Required, StringLength(128, MinimumLength = 6)]
    public string NewPassword { get; set; } = string.Empty;
}

public class ChangePasswordDto
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required, StringLength(128, MinimumLength = 6)]
    public string NewPassword { get; set; } = string.Empty;
}
