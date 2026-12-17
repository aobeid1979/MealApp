using System.Net;
using System.Text.Json;
using MealApp.Data;
using MealApp.Models;
using Microsoft.Extensions.DependencyInjection;

namespace MealApp.Tests;

public class RecipeBrowseTests
{
    // Title, category, preparation minutes, cooking minutes. Added in this order, so Id order = list order.
    private static readonly (string Title, string Category, int Prep, int Cook)[] Recipes =
    [
        ("Carbonara", "Pasta", 10, 15),       // 25 min
        ("Tomato Soup", "Soup", 10, 30),      // 40 min
        ("Apple Pie", "Baking", 30, 45),      // 75 min
        ("Bolognese", "Pasta", 15, 60),       // 75 min
        ("Pesto Pasta", "Pasta", 5, 10),      // 15 min
    ];

    private static async Task<(MealAppApiFactory Factory, HttpClient Client, Dictionary<string, int> CategoryIds)> CreateAsync()
    {
        var factory = new MealAppApiFactory();
        var client = factory.CreateClient();
        var categoryIds = new Dictionary<string, int>();

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        foreach (var name in Recipes.Select(recipe => recipe.Category).Distinct())
        {
            var category = new Category { Name = name };
            db.Categories.Add(category);
            await db.SaveChangesAsync();
            categoryIds[name] = category.Id;
        }

        foreach (var (title, category, prep, cook) in Recipes)
        {
            db.Recipes.Add(new Recipe
            {
                Title = title,
                Description = $"{title} description",
                PreparationTimeMinutes = prep,
                CookingTimeMinutes = cook,
                Servings = 4,
                CategoryId = categoryIds[category]
            });
            await db.SaveChangesAsync();
        }

        return (factory, client, categoryIds);
    }

    private static async Task<JsonElement> BrowseAsync(HttpClient client, string query)
    {
        var response = await client.GetAsync($"/api/recipe/browse{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.GetProperty("result").Clone();
    }

    private static string[] Titles(JsonElement page)
        => page.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("title").GetString()!).ToArray();

    [Fact]
    public async Task WithoutOptions_ReturnsTheFirstPageInAlphabeticalOrder()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var page = await BrowseAsync(client, "");

        Assert.Equal(new[] { "Apple Pie", "Bolognese", "Carbonara", "Pesto Pasta", "Tomato Soup" }, Titles(page));
        Assert.Equal(1, page.GetProperty("page").GetInt32());
        Assert.Equal(12, page.GetProperty("pageSize").GetInt32());
        Assert.Equal(5, page.GetProperty("totalCount").GetInt32());
        Assert.Equal(1, page.GetProperty("totalPages").GetInt32());
        Assert.Equal("title", page.GetProperty("sort").GetString());
    }

    [Fact]
    public async Task Pages_DoNotOverlap_AndATooHighPageShowsTheLastOne()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var second = await BrowseAsync(client, "?pageSize=2&page=2");
        Assert.Equal(new[] { "Carbonara", "Pesto Pasta" }, Titles(second));
        Assert.Equal(3, second.GetProperty("totalPages").GetInt32());

        var tooFar = await BrowseAsync(client, "?pageSize=2&page=99");
        Assert.Equal(3, tooFar.GetProperty("page").GetInt32());
        Assert.Equal(new[] { "Tomato Soup" }, Titles(tooFar));
    }

    [Fact]
    public async Task MaxTotalMinutes_CountsPreparationAndCooking_AndQuickestSortsByTotalTime()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var page = await BrowseAsync(client, "?maxTotalMinutes=40&sort=quickest");

        Assert.Equal(new[] { "Pesto Pasta", "Carbonara", "Tomato Soup" }, Titles(page));
        Assert.Equal(3, page.GetProperty("totalCount").GetInt32());
        Assert.Equal("quickest", page.GetProperty("sort").GetString());
    }

    [Fact]
    public async Task Newest_ShowsTheLastAddedRecipeFirst()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var page = await BrowseAsync(client, "?sort=newest");

        Assert.Equal(new[] { "Pesto Pasta", "Bolognese", "Apple Pie", "Tomato Soup", "Carbonara" }, Titles(page));
    }

    [Fact]
    public async Task SearchCategoryAndTime_WorkTogether()
    {
        var (factory, client, categoryIds) = await CreateAsync();
        await using var ownedFactory = factory;

        var pasta = await BrowseAsync(client, $"?categoryId={categoryIds["Pasta"]}&maxTotalMinutes=30");
        Assert.Equal(new[] { "Carbonara", "Pesto Pasta" }, Titles(pasta));

        var pestoQuickly = await BrowseAsync(client, $"?categoryId={categoryIds["Pasta"]}&search=pesto&maxTotalMinutes=30");
        Assert.Equal(new[] { "Pesto Pasta" }, Titles(pestoQuickly));

        // Bolognese matches the search but takes 75 minutes.
        var bologneseQuickly = await BrowseAsync(client, "?search=bolognese&maxTotalMinutes=30");
        Assert.Empty(Titles(bologneseQuickly));
    }

    [Fact]
    public async Task UnknownValues_AreCorrectedInsteadOfRejected()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var page = await BrowseAsync(client, "?sort=cheapest&pageSize=1000&page=-3&maxTotalMinutes=0");

        Assert.Equal("title", page.GetProperty("sort").GetString());
        Assert.Equal(48, page.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, page.GetProperty("page").GetInt32());
        Assert.Equal(5, page.GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task NoMatches_StillReportsOnePage()
    {
        var (factory, client, _) = await CreateAsync();
        await using var ownedFactory = factory;

        var page = await BrowseAsync(client, "?search=nothing-like-this");

        Assert.Empty(Titles(page));
        Assert.Equal(0, page.GetProperty("totalCount").GetInt32());
        Assert.Equal(1, page.GetProperty("totalPages").GetInt32());
    }
}
