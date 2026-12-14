using System.Text.Json.Serialization;

namespace MealApp.Models;

public class ApiResponse
{
    public bool IsSuccess { get; set; }

    public object? Result { get; set; }

    public List<string> ErrorMessages { get; set; } = [];

    /// <summary>
    /// For invalid input only: the messages for each field, keyed by the field's JSON name
    /// (for example "email" or "items[0].name"). Left out of the response when there are none.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public Dictionary<string, List<string>>? ValidationErrors { get; set; }

    public int StatusCode { get; set; }
}
