namespace MealApp.Services.WebSearch;

public interface IWebSearchClient
{
    Task<IReadOnlyList<WebSearchResult>> SearchAsync(string query, int maxResults, CancellationToken ct);
    Task<WebPage> FetchAsync(Uri url, CancellationToken ct);
}

public record WebSearchResult(string Title, string Url, string Content);
public record WebPage(string Title, string Url, string Content);

/// <summary>A safe failure: the message never contains the provider's response body or the API key.</summary>
public class WebSearchException(string code, string safeMessage) : Exception(safeMessage)
{
    public string Code { get; } = code;
}
