using MealApp.DTOs;
using MealApp.Models;
using MealApp.Services.Recipes;
using MealApp.Services.ShoppingLists;

namespace MealApp.Tests;

/// <summary>Rules that moved out of the controllers into services, tested without HTTP or a database.</summary>
public class ServiceRuleTests
{
    [Fact]
    public void MergedItems_ScaleEachRecipeToPlannedServingsAndAddUpPerIngredientAndUnit()
    {
        var pasta = Recipe(servings: 2, (IngredientId: 1, UnitId: 1, Quantity: 200m), (IngredientId: 2, UnitId: 2, Quantity: 1m));
        var salad = Recipe(servings: 4, (IngredientId: 1, UnitId: 1, Quantity: 100m));

        var items = ShoppingListService.BuildMergedItems(
        [
            new MealPlan { Recipe = pasta, Servings = 4 },
            new MealPlan { Recipe = salad, Servings = 2 },
            new MealPlan { Recipe = null, Servings = 3 }
        ]);

        Assert.Equal(2, items.Count);
        Assert.Equal(450m, items.Single(item => item.IngredientId == 1).Quantity);
        Assert.Equal(2m, items.Single(item => item.IngredientId == 2).Quantity);
        Assert.All(items, item =>
        {
            Assert.True(item.IsGenerated);
            Assert.False(item.IsChecked);
        });
    }

    [Fact]
    public void MergedItems_KeepRecipeQuantityWhenRecipeHasNoServings()
    {
        var items = ShoppingListService.BuildMergedItems(
            [new MealPlan { Recipe = Recipe(servings: 0, (IngredientId: 1, UnitId: 1, Quantity: 3m)), Servings = 5 }]);

        Assert.Equal(3m, Assert.Single(items).Quantity);
    }

    [Fact]
    public void SameIngredientInDifferentUnits_StaysSeparate()
    {
        var recipe = Recipe(servings: 1, (IngredientId: 1, UnitId: 1, Quantity: 1m), (IngredientId: 1, UnitId: 2, Quantity: 5m));

        var items = ShoppingListService.BuildMergedItems([new MealPlan { Recipe = recipe, Servings = 1 }]);

        Assert.Equal(2, items.Count);
    }

    [Fact]
    public void GroupedItems_AreOrderedByCategoryThenItemName()
    {
        var groups = ShoppingListService.GroupByCategory(
        [
            Item("Milk", categoryId: 2, category: "Dairy"),
            Item("Apples", categoryId: 1, category: "Fruit"),
            Item("Butter", categoryId: 2, category: "Dairy"),
            Item(customName: "Candles")
        ]);

        Assert.Equal(new string?[] { null, "Dairy", "Fruit" }, groups.Select(group => group.CategoryName));
        Assert.Equal(new string?[] { "Butter", "Milk" }, groups[1].Items.Select(item => item.IngredientName));
        Assert.Equal("Candles", Assert.Single(groups[0].Items).CustomName);
    }

    [Theory]
    [InlineData(0, "Servings must be greater than zero.")]
    [InlineData(-3, "Servings must be greater than zero.")]
    [InlineData(51, "Servings cannot be greater than 50.")]
    [InlineData(1, null)]
    [InlineData(50, null)]
    public void PreviewServings_MustBeBetweenOneAndFifty(int servings, string? expectedError)
    {
        Assert.Equal(expectedError, RecipeService.ValidateServings(servings));
    }

    private static Recipe Recipe(int servings, params (int IngredientId, int UnitId, decimal Quantity)[] ingredients) => new()
    {
        Title = "Test",
        Servings = servings,
        RecipeIngredients = ingredients
            .Select(ingredient => new RecipeIngredient
            {
                IngredientId = ingredient.IngredientId,
                UnitId = ingredient.UnitId,
                Quantity = ingredient.Quantity
            })
            .ToList()
    };

    private static ShoppingListItemResponseDto Item(
        string? ingredientName = null,
        int? categoryId = null,
        string? category = null,
        string? customName = null) => new()
    {
        IngredientName = ingredientName,
        CustomName = customName,
        IngredientCategoryId = categoryId,
        IngredientCategoryName = category
    };
}
