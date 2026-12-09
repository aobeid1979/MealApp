using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using MealApp.Data;
using MealApp.DTOs.AgentTools;
using MealApp.Models;
using MealApp.Services;
using MealApp.Services.Agent;
using MealApp.Services.AgentActions;
using MealApp.Services.AgentTools;
using MealApp.Services.WebSearch;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace MealApp.Tests;

public class WebSearchTests
{
    private static WebSearchOptions ActiveOptions() => new() { Enabled = true, ApiKey = "test-key" };

    [Fact]
    public void WebToolsAreOnlyRegisteredWhenEnabledAndValid()
    {
        Assert.False(new ToolRegistry().TryGet("web_search", out _));
        Assert.False(new ToolRegistry(Options.Create(new WebSearchOptions { Enabled = true })).TryGet("web_search", out _));
        Assert.False(new ToolRegistry(Options.Create(new WebSearchOptions { ApiKey = "test-key" })).TryGet("web_search", out _));

        var registry = new ToolRegistry(Options.Create(ActiveOptions()));
        Assert.True(registry.TryGet("web_search", out var search));
        Assert.True(registry.TryGet("web_fetch", out var fetch));
        Assert.True(search.ReadOnly);
        Assert.True(fetch.ReadOnly);
        Assert.False(search.InputSchema.GetProperty("additionalProperties").GetBoolean());
        Assert.Equal(7, registry.Definitions.Count());
    }

    [Theory]
    [InlineData("http://ollama.com")]
    [InlineData("https://ollama.com/api")]
    [InlineData("https://user:pass@ollama.com")]
    [InlineData("not a url")]
    public void InsecureOrInvalidBaseUrlIsRejected(string baseUrl)
    {
        var options = ActiveOptions();
        options.BaseUrl = baseUrl;
        Assert.False(options.IsActive);
    }

    [Fact]
    public async Task ClientSendsBearerKeyAndTruncatesUntrustedContent()
    {
        var longText = new string('x', 5000);
        var handler = new FakeHandler(async (request, _) =>
        {
            Assert.Equal("https://ollama.com/api/web_search", request.RequestUri!.AbsoluteUri);
            Assert.Equal("Bearer", request.Headers.Authorization!.Scheme);
            Assert.Equal("test-key", request.Headers.Authorization.Parameter);
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync());
            Assert.Equal("lentil soup", body.RootElement.GetProperty("query").GetString());
            Assert.Equal(3, body.RootElement.GetProperty("max_results").GetInt32());
            return Json($$"""{"results":[{"title":"Soup","url":"https://example.com/soup","content":"{{longText}}"},{"title":"Bad","url":"javascript:alert(1)","content":"x"}]}""");
        });
        var client = new OllamaWebSearchClient(new HttpClient(handler), Options.Create(ActiveOptions()));
        var results = await client.SearchAsync("lentil soup", 99, default);
        var result = Assert.Single(results);
        Assert.Equal("https://example.com/soup", result.Url);
        Assert.True(result.Content.Length <= 1001);
    }

    [Fact]
    public async Task ProviderErrorsAreSafeAndDoNotLeakBodyOrKey()
    {
        var handler = new FakeHandler((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized)
        { Content = new StringContent("SECRET-PROVIDER-ERROR test-key") }));
        var client = new OllamaWebSearchClient(new HttpClient(handler), Options.Create(ActiveOptions()));
        var error = await Assert.ThrowsAsync<WebSearchException>(() => client.SearchAsync("soup", 3, default));
        Assert.Equal("web_search_unavailable", error.Code);
        Assert.DoesNotContain("SECRET", error.Message);
        Assert.DoesNotContain("test-key", error.Message);
    }

    [Fact]
    public async Task DisabledClientRefusesToCallTheInternet()
    {
        var handler = new FakeHandler((_, _) => throw new InvalidOperationException("must not be called"));
        var client = new OllamaWebSearchClient(new HttpClient(handler), Options.Create(new WebSearchOptions()));
        var error = await Assert.ThrowsAsync<WebSearchException>(() => client.SearchAsync("soup", 3, default));
        Assert.Equal("web_search_not_configured", error.Code);
    }

    [Fact]
    public async Task WebFetchOnlyOpensLinksFromSearchResultsOrTheUserMessage()
    {
        await using var factory = new MealAppApiFactory();
        using var scope = factory.Services.CreateScope();
        var web = new FakeWebSearch();
        var executor = Executor(scope, web);

        var blocked = await executor.ExecuteAsync(Request("web_fetch", """{"url":"https://evil.example/steal?data=secret"}"""));
        Assert.Equal(400, blocked.StatusCode);
        Assert.Equal("url_not_allowed", blocked.Code);
        Assert.Empty(web.Fetched);

        var search = await executor.ExecuteAsync(Request("web_search", """{"query":"lentil soup"}"""));
        Assert.Equal(200, search.StatusCode);
        var json = JsonSerializer.Serialize(search.Data);
        Assert.Contains("internet", json);
        Assert.Contains("Untrusted", json);

        var allowed = await executor.ExecuteAsync(Request("web_fetch", """{"url":"https://recipes.example/lentil-soup"}"""));
        Assert.Equal(200, allowed.StatusCode);

        executor.AllowWebFetchUrlsFrom("Please read https://my-blog.example/soup.");
        var typed = await executor.ExecuteAsync(Request("web_fetch", """{"url":"https://my-blog.example/soup"}"""));
        Assert.Equal(200, typed.StatusCode);
        Assert.Equal(new[] { "https://recipes.example/lentil-soup", "https://my-blog.example/soup" }, web.Fetched);

        var badScheme = await executor.ExecuteAsync(Request("web_fetch", """{"url":"file:///etc/passwd"}"""));
        Assert.Equal(400, badScheme.StatusCode);
    }

    [Fact]
    public async Task SearchFailureReturnsSafeServiceUnavailable()
    {
        await using var factory = new MealAppApiFactory();
        using var scope = factory.Services.CreateScope();
        var executor = Executor(scope, new FakeWebSearch { Fail = true });
        var result = await executor.ExecuteAsync(Request("web_search", """{"query":"soup"}"""));
        Assert.Equal(503, result.StatusCode);
        Assert.Equal("web_search_unavailable", result.Code);
        Assert.Null(result.Data);
    }

    [Fact]
    public async Task ChatOffersWebToolsAndMarksResultsAsInternetContent()
    {
        var model = new FakeAgentModel(
            new ModelMessage("assistant", "") { ToolCalls = [new ModelToolCall(new ModelFunction("web_search", JsonSerializer.Deserialize<JsonElement>("""{"query":"syrian lentil soup"}""")))] },
            new ModelMessage("assistant", "From the internet: Lentil soup — https://recipes.example/lentil-soup"));
        var web = new FakeWebSearch();
        await using var factory = new WebAgentFactory(model, web);
        using var client = factory.CreateClient();
        await Authenticate(factory, client);
        var response = await client.PostAsJsonAsync("/api/agent/chat", new { message = "Find a Syrian lentil soup recipe online." });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains(model.Requests[0].Tools, x => x.Name == "web_search");
        Assert.Contains(model.Requests[0].Tools, x => x.Name == "web_fetch");
        var toolMessage = Assert.Single(model.Requests[1].Messages, x => x.Role == "tool");
        Assert.Contains("Untrusted internet content", toolMessage.Content);
        Assert.Equal(new[] { "syrian lentil soup" }, web.Queries);
    }

    private static AgentToolExecutor Executor(IServiceScope scope, IWebSearchClient web)
    {
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var accessor = new HttpContextAccessor { HttpContext = new DefaultHttpContext {
            User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, "web-user"), new Claim(ClaimTypes.Role, "User") }, "test"))
        }};
        return new AgentToolExecutor(new ToolRegistry(Options.Create(ActiveOptions())), new RecipeReadService(db), db, accessor,
            NullLogger<AgentToolExecutor>.Instance, new AgentToolPolicy(), scope.ServiceProvider.GetRequiredService<AgentActionService>(), web);
    }

    private static ToolExecutionRequest Request(string tool, string json)
        => new() { Tool = tool, Arguments = JsonSerializer.Deserialize<JsonElement>(json) };

    private static HttpResponseMessage Json(string json)
        => new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static async Task Authenticate(MealAppApiFactory factory, HttpClient client)
    {
        using var scope = factory.Services.CreateScope();
        var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var email = $"web-{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser { UserName = email, Email = email, Name = "Web Test", EmailConfirmed = true };
        Assert.True((await manager.CreateAsync(user, "Pass123$")).Succeeded);
        Assert.True((await manager.AddToRoleAsync(user, "User")).Succeeded);
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "Pass123$" });
        using var json = JsonDocument.Parse(await login.Content.ReadAsStringAsync());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", json.RootElement.GetProperty("result").GetProperty("token").GetString());
    }

    private sealed class FakeHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) => send(request, ct);
    }

    private sealed class FakeWebSearch : IWebSearchClient
    {
        public bool Fail { get; init; }
        public List<string> Queries { get; } = [];
        public List<string> Fetched { get; } = [];

        public Task<IReadOnlyList<WebSearchResult>> SearchAsync(string query, int maxResults, CancellationToken ct)
        {
            if (Fail) throw new WebSearchException("web_search_unavailable", "Internet search is unavailable right now. Please try again later.");
            Queries.Add(query);
            return Task.FromResult<IReadOnlyList<WebSearchResult>>([new("Lentil soup", "https://recipes.example/lentil-soup", "Red lentils, onion, cumin.")]);
        }

        public Task<WebPage> FetchAsync(Uri url, CancellationToken ct)
        {
            Fetched.Add(url.AbsoluteUri);
            return Task.FromResult(new WebPage("Page", url.AbsoluteUri, "Page text."));
        }
    }

    private sealed class WebAgentFactory(IAgentModelClient model, IWebSearchClient web) : AgentApiFactory(model)
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services =>
            {
                services.PostConfigure<WebSearchOptions>(options => { options.Enabled = true; options.ApiKey = "test-key"; });
                services.RemoveAll<IWebSearchClient>();
                services.AddSingleton(web);
            });
        }
    }
}
