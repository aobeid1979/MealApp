namespace MealApp.Models;

/// <summary>
/// Turns ASP.NET model-state keys ("Email", "$.dateOfBirth", "Items[0].Name") into the JSON field names
/// the frontend uses ("email", "dateOfBirth", "items[0].name"), so it can show each message under its field.
/// </summary>
public static class ValidationFieldName
{
    /// <summary>Returns null when the error is about the request as a whole and not one field.</summary>
    public static string? FromModelStateKey(string? key)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return null;
        }

        var path = key.Trim();

        if (path.StartsWith("$"))
        {
            path = path.TrimStart('$').TrimStart('.');
        }

        if (path.Length == 0)
        {
            return null;
        }

        var segments = path.Split('.', StringSplitOptions.RemoveEmptyEntries).Select(CamelCase);
        return string.Join('.', segments);
    }

    /// <summary>Groups messages by field; messages that belong to no field are left out (they are in ErrorMessages).</summary>
    public static Dictionary<string, List<string>>? Group(IEnumerable<(string? Field, List<string> Messages)> entries)
    {
        var grouped = new Dictionary<string, List<string>>(StringComparer.Ordinal);

        foreach (var (field, messages) in entries)
        {
            if (field is null)
            {
                continue;
            }

            if (!grouped.TryGetValue(field, out var list))
            {
                list = [];
                grouped[field] = list;
            }

            list.AddRange(messages.Where(message => !list.Contains(message)));
        }

        return grouped.Count > 0 ? grouped : null;
    }

    private static string CamelCase(string segment) =>
        segment.Length > 0 && char.IsUpper(segment[0])
            ? char.ToLowerInvariant(segment[0]) + segment[1..]
            : segment;
}
