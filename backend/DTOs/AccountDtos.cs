using System.ComponentModel.DataAnnotations;

namespace MealApp.DTOs;

public class UpdateProfileDto
{
    [Required, StringLength(100)] public string FirstName { get; set; } = "";
    [Required, StringLength(100)] public string LastName { get; set; } = "";
}
public class UpdatePreferencesDto
{
    [Range(1, 50)] public int? DefaultServings { get; set; }
    public bool HideCompletedShoppingItems { get; set; }
}
public class ChangeEmailRequestDto
{
    [Required, EmailAddress, StringLength(254)] public string NewEmail { get; set; } = "";
    [Required] public string CurrentPassword { get; set; } = "";
}
public class ConfirmEmailChangeDto
{
    [Required, EmailAddress, StringLength(254)] public string NewEmail { get; set; } = "";
    [Required, StringLength(4096)] public string Token { get; set; } = "";
}
public class DeleteAccountDto
{
    [Required] public string CurrentPassword { get; set; } = "";
    [Required] public string Confirmation { get; set; } = "";
}
