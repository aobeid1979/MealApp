namespace MealApp.Services.WebSearch;

/// <summary>
/// Settings for the agent's internet tools (web_search and web_fetch), bound from "Agent:WebSearch".
/// The API key is a secret: keep it in user-secrets or environment variables, never in appsettings or Git.
/// </summary>
public class WebSearchOptions
{
    public bool Enabled { get; set; }
    public string Provider { get; set; } = "Ollama";
    public string BaseUrl { get; set; } = "https://ollama.com";
    public string ApiKey { get; set; } = "";
    public int MaxResults { get; set; } = 3;
    public int MaxContentCharacters { get; set; } = 1000;
    public int MaxFetchCharacters { get; set; } = 3000;
    public int TimeoutSeconds { get; set; } = 20;

    public bool IsActive => Enabled && IsValid();

    public bool IsValid() => Provider == "Ollama"
        && !string.IsNullOrWhiteSpace(ApiKey) && ApiKey.Length <= 500
        && Uri.TryCreate(BaseUrl, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && uri.AbsolutePath == "/" && uri.Query.Length == 0 && uri.Fragment.Length == 0 && uri.UserInfo.Length == 0
        && MaxResults is >= 1 and <= 10
        && MaxContentCharacters is >= 200 and <= 5000
        && MaxFetchCharacters is >= 500 and <= 10000
        && TimeoutSeconds is >= 1 and <= 60;
}
