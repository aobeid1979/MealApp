using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace MealApp.Services.WebSearch;

/// <summary>
/// Calls Ollama's hosted web search API (https://ollama.com/api/web_search and /api/web_fetch).
/// Pages are fetched by Ollama's servers, not by this backend, so a URL cannot reach MealApp's own network.
/// </summary>
public class OllamaWebSearchClient(HttpClient httpClient, IOptions<WebSearchOptions> options) : IWebSearchClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const int MaximumResponseBytes = 2 * 1024 * 1024;

    public async Task<IReadOnlyList<WebSearchResult>> SearchAsync(string query, int maxResults, CancellationToken ct)
    {
        var settings = Settings();
        using var root = await PostAsync(settings, "api/web_search",
            new { query, max_results = Math.Clamp(maxResults, 1, settings.MaxResults) }, ct);
        if (!root.RootElement.TryGetProperty("results", out var results) || results.ValueKind != JsonValueKind.Array)
            throw Malformed();
        var list = new List<WebSearchResult>();
        foreach (var item in results.EnumerateArray().Take(settings.MaxResults))
        {
            if (item.ValueKind != JsonValueKind.Object) throw Malformed();
            var url = Text(item, "url");
            // Only keep http(s) links; anything else is dropped rather than shown to the model.
            if (!IsWebUrl(url)) continue;
            list.Add(new(Limit(Text(item, "title"), 300), url, Limit(Text(item, "content"), settings.MaxContentCharacters)));
        }
        return list;
    }

    public async Task<WebPage> FetchAsync(Uri url, CancellationToken ct)
    {
        var settings = Settings();
        using var root = await PostAsync(settings, "api/web_fetch", new { url = url.AbsoluteUri }, ct);
        if (root.RootElement.ValueKind != JsonValueKind.Object) throw Malformed();
        return new(Limit(Text(root.RootElement, "title"), 300), url.AbsoluteUri,
            Limit(Text(root.RootElement, "content"), settings.MaxFetchCharacters));
    }

    public static bool IsWebUrl(string? value)
        => Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp)
            && uri.UserInfo.Length == 0 && uri.Host.Length > 0 && value!.Length <= 2048;

    private WebSearchOptions Settings()
    {
        var settings = options.Value;
        if (!settings.IsActive)
            throw new WebSearchException("web_search_not_configured", "Internet search is not configured or enabled.");
        return settings;
    }

    private async Task<JsonDocument> PostAsync(WebSearchOptions settings, string path, object payload, CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(settings.TimeoutSeconds));
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(new Uri(settings.BaseUrl), path))
            {
                Content = JsonContent.Create(payload, options: JsonOptions)
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.ApiKey);
            using var response = await httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            if (!response.IsSuccessStatusCode)
                throw new WebSearchException("web_search_unavailable", "Internet search is unavailable right now. Please try again later.");
            if (response.Content.Headers.ContentLength > MaximumResponseBytes) throw Malformed();
            await using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var buffer = new MemoryStream();
            var bytes = new byte[8192];
            int count;
            while ((count = await stream.ReadAsync(bytes, timeout.Token)) > 0)
            {
                if (buffer.Length + count > MaximumResponseBytes) throw Malformed();
                await buffer.WriteAsync(bytes.AsMemory(0, count), timeout.Token);
            }
            return JsonDocument.Parse(buffer.ToArray());
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new WebSearchException("web_search_timeout", "Internet search took too long. Please try again.");
        }
        catch (HttpRequestException)
        {
            throw new WebSearchException("web_search_unavailable", "Unable to reach the internet search service.");
        }
        catch (JsonException) { throw Malformed(); }
    }

    private static string Text(JsonElement element, string name)
        => element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString()!.Trim() : "";

    private static string Limit(string text, int max) => text.Length <= max ? text : text[..max] + "…";

    private static WebSearchException Malformed()
        => new("web_search_malformed_response", "The internet search service returned an invalid response.");
}
