namespace MealApp.DTOs;

/// <summary>
/// What GET /api/recipe/browse can be asked for. Every value is optional and comes from the
/// address bar, so values out of range are corrected instead of rejected.
/// </summary>
public record RecipeBrowseOptions(
    string? Search = null,
    int? CategoryId = null,
    int? MaxTotalMinutes = null,
    string? Sort = null,
    int? Page = null,
    int? PageSize = null);

/// <summary>One page of recipes, with what is needed to show page numbers.</summary>
public class RecipePageResponseDto
{
    public List<RecipeResponseDto> Items { get; set; } = [];

    /// <summary>The page that was returned (corrected to the last page if a higher one was asked for).</summary>
    public int Page { get; set; }

    public int PageSize { get; set; }

    /// <summary>All recipes that match the filters, on every page.</summary>
    public int TotalCount { get; set; }

    /// <summary>At least 1, also when nothing matches.</summary>
    public int TotalPages { get; set; }

    /// <summary>The sort order that was used: "title", "quickest" or "newest".</summary>
    public string Sort { get; set; } = RecipeSortOrder.Title;
}

/// <summary>The sort orders recipe browsing understands.</summary>
public static class RecipeSortOrder
{
    public const string Title = "title";
    public const string Quickest = "quickest";
    public const string Newest = "newest";

    /// <summary>Unknown or empty values fall back to alphabetical order.</summary>
    public static string Normalize(string? sort) => sort?.Trim().ToLowerInvariant() switch
    {
        Quickest => Quickest,
        Newest => Newest,
        _ => Title
    };
}
