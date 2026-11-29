using System.Linq.Expressions;
using MealApp.Data;
using MealApp.DTOs;
using MealApp.Models;
using Microsoft.EntityFrameworkCore;

namespace MealApp.Services.ShoppingLists;

/// <summary>
/// Business rules for a user's shopping list: generating it from the meal plan,
/// adding and merging items, and the bulk actions. Every method is limited to the given user's data.
/// </summary>
public class ShoppingListService(ApplicationDbContext context)
{
    private const string ListNotFound = "Shopping list not found.";
    private const string ItemNotFound = "Shopping list item not found.";
    public const int MaxNameLength = 100;

    private static readonly Expression<Func<ShoppingListItem, ShoppingListItemResponseDto>> ToItemDto = item => new ShoppingListItemResponseDto
    {
        Id = item.Id,
        IngredientId = item.IngredientId,
        IngredientName = item.Ingredient != null ? item.Ingredient.Name : null,
        CustomName = item.CustomName,
        ItemName = item.Ingredient != null ? item.Ingredient.Name : item.CustomName,
        IngredientCategoryId = item.Ingredient != null && item.Ingredient.IngredientCategory != null
            ? item.Ingredient.IngredientCategory.Id
            : null,
        IngredientCategoryName = item.Ingredient != null && item.Ingredient.IngredientCategory != null
            ? item.Ingredient.IngredientCategory.Name
            : null,
        Quantity = item.Quantity,
        UnitId = item.UnitId,
        UnitName = item.Unit != null ? item.Unit.Name : null,
        UnitShortName = item.Unit != null ? item.Unit.ShortName : null,
        IsChecked = item.IsChecked,
        IsGenerated = item.IsGenerated == true
    };

    // ---------- Generating from the meal plan ----------

    /// <summary>Fills the user's list from all planned meals, or only those between from and to.</summary>
    public async Task<ServiceResult<ShoppingListResponseDto?>> GenerateAsync(string userId, DateTime? from, DateTime? to)
    {
        if (from.HasValue && to.HasValue && from.Value > to.Value)
        {
            return ServiceResult<ShoppingListResponseDto?>.Invalid("Invalid date range.");
        }

        var mealPlanQuery = context.MealPlans.Where(mealPlan => mealPlan.UserId == userId);

        if (from.HasValue && to.HasValue)
        {
            mealPlanQuery = mealPlanQuery.Where(mealPlan => mealPlan.PlannedDate >= from.Value && mealPlan.PlannedDate <= to.Value);
        }

        var shoppingList = await GetOrCreateListAsync(userId);
        var mealPlans = await mealPlanQuery
            .Include(mealPlan => mealPlan.Recipe)
                .ThenInclude(recipe => recipe!.RecipeIngredients)
            .ToListAsync();

        await SyncGeneratedItemsAsync(shoppingList.Id, userId, BuildMergedItems(mealPlans));
        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListResponseDto?>.Success(await GetListDtoAsync(shoppingList.Id, userId));
    }

    /// <summary>Fills the user's list from the chosen planned meals only.</summary>
    public async Task<ServiceResult<ShoppingListResponseDto?>> GenerateSelectedAsync(string userId, GenerateSelectedShoppingListDto dto)
    {
        if (dto.MealPlanIds is null || dto.MealPlanIds.Count == 0)
        {
            return ServiceResult<ShoppingListResponseDto?>.Invalid("Meal plan ids are required.");
        }

        var mealPlanIds = dto.MealPlanIds.Distinct().ToList();
        var name = dto.Name?.Trim();

        if (name is not null && name.Length > MaxNameLength)
        {
            return ServiceResult<ShoppingListResponseDto?>.Invalid($"Shopping list name cannot be longer than {MaxNameLength} characters.");
        }

        var mealPlans = await context.MealPlans
            .Where(mealPlan => mealPlan.UserId == userId && mealPlanIds.Contains(mealPlan.Id))
            .Include(mealPlan => mealPlan.Recipe)
                .ThenInclude(recipe => recipe!.RecipeIngredients)
            .ToListAsync();

        if (mealPlans.Count == 0)
        {
            return ServiceResult<ShoppingListResponseDto?>.Invalid("No valid meal plans found.");
        }

        var mergedItems = BuildMergedItems(mealPlans);
        var shoppingList = await GetOrCreateListAsync(userId, string.IsNullOrWhiteSpace(name) ? null : name);

        await SyncGeneratedItemsAsync(shoppingList.Id, userId, mergedItems);
        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListResponseDto?>.Success(await GetListDtoAsync(shoppingList.Id, userId));
    }

    /// <summary>
    /// One item per ingredient and unit, with each recipe's quantities scaled from the recipe's
    /// servings to the planned servings and then added together.
    /// </summary>
    public static List<ShoppingListItem> BuildMergedItems(IEnumerable<MealPlan> mealPlans)
    {
        return mealPlans
            .Where(mealPlan => mealPlan.Recipe is not null)
            .SelectMany(mealPlan => mealPlan.Recipe!.RecipeIngredients.Select(recipeIngredient => new
            {
                recipeIngredient.IngredientId,
                recipeIngredient.UnitId,
                Quantity = mealPlan.Recipe.Servings > 0
                    ? recipeIngredient.Quantity * mealPlan.Servings / mealPlan.Recipe.Servings
                    : recipeIngredient.Quantity
            }))
            .GroupBy(item => new { item.IngredientId, item.UnitId })
            .Select(group => new ShoppingListItem
            {
                IngredientId = group.Key.IngredientId,
                UnitId = group.Key.UnitId,
                Quantity = group.Sum(item => item.Quantity),
                IsChecked = false,
                IsGenerated = true
            })
            .ToList();
    }

    // ---------- Reading ----------

    /// <summary>The user's active list (the oldest one), as a list of zero or one.</summary>
    public async Task<List<ShoppingListResponseDto>> GetMyListsAsync(string userId)
    {
        var activeListId = await context.ShoppingLists
            .Where(shoppingList => shoppingList.UserId == userId)
            .OrderBy(shoppingList => shoppingList.CreatedAt)
            .Select(shoppingList => (int?)shoppingList.Id)
            .FirstOrDefaultAsync();

        return await ProjectLists(context.ShoppingLists
                .Where(shoppingList => shoppingList.Id == activeListId && shoppingList.UserId == userId))
            .ToListAsync();
    }

    public async Task<ServiceResult<ShoppingListResponseDto>> GetAsync(string userId, int id)
    {
        var shoppingList = await GetListDtoAsync(id, userId);
        return shoppingList is null
            ? ServiceResult<ShoppingListResponseDto>.NotFound(ListNotFound)
            : ServiceResult<ShoppingListResponseDto>.Success(shoppingList);
    }

    /// <summary>The list's items grouped by ingredient category; custom items share the group without a category.</summary>
    public async Task<ServiceResult<List<ShoppingListGroupedResponseDto>>> GetGroupedAsync(string userId, int id)
    {
        if (!await OwnsListAsync(userId, id))
        {
            return ServiceResult<List<ShoppingListGroupedResponseDto>>.NotFound(ListNotFound);
        }

        var items = await ItemsOf(userId, id).Select(ToItemDto).ToListAsync();

        return ServiceResult<List<ShoppingListGroupedResponseDto>>.Success(GroupByCategory(items));
    }

    public static List<ShoppingListGroupedResponseDto> GroupByCategory(IEnumerable<ShoppingListItemResponseDto> items)
    {
        return items
            .GroupBy(item => new { CategoryId = item.IngredientCategoryId, CategoryName = item.IngredientCategoryName })
            .OrderBy(group => group.Key.CategoryName)
            .Select(group => new ShoppingListGroupedResponseDto
            {
                CategoryId = group.Key.CategoryId,
                CategoryName = group.Key.CategoryName,
                Items = group.OrderBy(item => item.IngredientName ?? item.CustomName).ToList()
            })
            .ToList();
    }

    // ---------- Whole-list actions ----------

    public async Task<ServiceResult<ShoppingListResponseDto?>> RenameAsync(string userId, int id, UpdateShoppingListDto dto)
    {
        var shoppingList = await FindListAsync(userId, id);

        if (shoppingList is null)
        {
            return ServiceResult<ShoppingListResponseDto?>.NotFound(ListNotFound);
        }

        shoppingList.Name = dto.Name;
        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListResponseDto?>.Success(await GetListDtoAsync(shoppingList.Id, userId));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteAsync(string userId, int id)
    {
        var shoppingList = await FindListAsync(userId, id);

        if (shoppingList is null)
        {
            return ServiceResult<ApiMessage>.NotFound(ListNotFound);
        }

        context.ShoppingLists.Remove(shoppingList);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Shopping list deleted successfully."));
    }

    public Task<ServiceResult<ApiMessage>> ClearCheckedItemsAsync(string userId, int id)
        => RemoveItemsAsync(userId, id, onlyChecked: true, "Checked shopping list items cleared successfully.");

    public Task<ServiceResult<ApiMessage>> ClearItemsAsync(string userId, int id)
        => RemoveItemsAsync(userId, id, onlyChecked: false, "Shopping list cleared successfully.");

    public async Task<ServiceResult<ShoppingListResponseDto?>> SetAllCheckedAsync(string userId, int id, bool isChecked)
    {
        if (!await OwnsListAsync(userId, id))
        {
            return ServiceResult<ShoppingListResponseDto?>.NotFound(ListNotFound);
        }

        foreach (var item in await ItemsOf(userId, id).ToListAsync())
        {
            item.IsChecked = isChecked;
        }

        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListResponseDto?>.Success(await GetListDtoAsync(id, userId));
    }

    // ---------- Single items ----------

    /// <summary>
    /// Adds an ingredient (with quantity and unit) or a custom item. If the same item is already on the list
    /// (and was added by hand), the quantities are added together instead.
    /// </summary>
    public async Task<ServiceResult<ShoppingListItemResponseDto?>> AddItemAsync(string userId, int id, CreateShoppingListItemDto dto)
    {
        if (!await OwnsListAsync(userId, id))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.NotFound(ListNotFound);
        }

        var customName = dto.CustomName?.Trim();
        var hasIngredient = dto.IngredientId.HasValue;
        var hasCustomName = !string.IsNullOrWhiteSpace(customName);

        if (hasIngredient == hasCustomName)
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Select an ingredient or enter a custom item name.");
        }

        if (dto.Quantity is <= 0)
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Quantity must be greater than zero.");
        }

        if (hasIngredient && (!dto.Quantity.HasValue || !dto.UnitId.HasValue))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Quantity and unit are required for ingredient items.");
        }

        if (hasIngredient && !await context.Ingredients.AnyAsync(ingredient => ingredient.Id == dto.IngredientId))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Ingredient does not exist.");
        }

        if (dto.UnitId.HasValue && !await context.Units.AnyAsync(unit => unit.Id == dto.UnitId))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Unit does not exist.");
        }

        var item = hasIngredient
            ? await ItemsOf(userId, id).FirstOrDefaultAsync(existing => existing.IngredientId == dto.IngredientId
                && existing.UnitId == dto.UnitId
                && existing.CustomName == null
                && existing.IsGenerated == false)
            : await FindCustomItemAsync(userId, id, customName!, dto.UnitId);

        if (item is null)
        {
            item = new ShoppingListItem
            {
                ShoppingListId = id,
                IngredientId = dto.IngredientId,
                CustomName = hasCustomName ? customName : null,
                Quantity = dto.Quantity,
                UnitId = dto.UnitId,
                IsChecked = false,
                IsGenerated = false
            };

            context.ShoppingListItems.Add(item);
        }
        else if (dto.Quantity.HasValue)
        {
            item.Quantity = (item.Quantity ?? 0) + dto.Quantity.Value;
        }

        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListItemResponseDto?>.Success(await GetItemDtoAsync(item.Id, userId));
    }

    public async Task<ServiceResult<ShoppingListItemResponseDto?>> ToggleItemAsync(string userId, int itemId)
    {
        var item = await FindOwnedItemAsync(userId, itemId);

        if (item is null)
        {
            return ServiceResult<ShoppingListItemResponseDto?>.NotFound(ItemNotFound);
        }

        item.IsChecked = !item.IsChecked;
        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListItemResponseDto?>.Success(await GetItemDtoAsync(item.Id, userId));
    }

    /// <summary>
    /// Changes an item's quantity and unit. If that makes it identical to another item on the same list,
    /// the two are merged into the other one.
    /// </summary>
    public async Task<ServiceResult<ShoppingListItemResponseDto?>> UpdateItemAsync(string userId, int itemId, UpdateShoppingListItemDto dto)
    {
        if (dto.Quantity is <= 0)
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Quantity must be greater than zero.");
        }

        if (dto.UnitId.HasValue && !await context.Units.AnyAsync(unit => unit.Id == dto.UnitId))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Unit does not exist.");
        }

        var item = await FindOwnedItemAsync(userId, itemId);

        if (item is null)
        {
            return ServiceResult<ShoppingListItemResponseDto?>.NotFound(ItemNotFound);
        }

        if (item.IngredientId.HasValue && (!dto.Quantity.HasValue || !dto.UnitId.HasValue))
        {
            return ServiceResult<ShoppingListItemResponseDto?>.Invalid("Quantity and unit are required for ingredient items.");
        }

        var duplicate = await ItemsOf(userId, item.ShoppingListId)
            .FirstOrDefaultAsync(existing => existing.Id != item.Id
                && existing.IngredientId == item.IngredientId
                && existing.UnitId == dto.UnitId
                && existing.CustomName == item.CustomName
                && existing.IsGenerated == item.IsGenerated);

        if (duplicate is not null)
        {
            if (dto.Quantity.HasValue)
            {
                duplicate.Quantity = (duplicate.Quantity ?? 0) + dto.Quantity.Value;
            }

            context.ShoppingListItems.Remove(item);
            await context.SaveChangesAsync();

            return ServiceResult<ShoppingListItemResponseDto?>.Success(await GetItemDtoAsync(duplicate.Id, userId));
        }

        item.Quantity = dto.Quantity;
        item.UnitId = dto.UnitId;
        await context.SaveChangesAsync();

        return ServiceResult<ShoppingListItemResponseDto?>.Success(await GetItemDtoAsync(item.Id, userId));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteItemAsync(string userId, int itemId)
    {
        var item = await FindOwnedItemAsync(userId, itemId);

        if (item is null)
        {
            return ServiceResult<ApiMessage>.NotFound(ItemNotFound);
        }

        context.ShoppingListItems.Remove(item);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Shopping list item deleted successfully."));
    }

    // ---------- Helpers ----------

    private Task<bool> OwnsListAsync(string userId, int id)
        => context.ShoppingLists.AnyAsync(shoppingList => shoppingList.Id == id && shoppingList.UserId == userId);

    private Task<ShoppingList?> FindListAsync(string userId, int id)
        => context.ShoppingLists.FirstOrDefaultAsync(shoppingList => shoppingList.Id == id && shoppingList.UserId == userId);

    private IQueryable<ShoppingListItem> ItemsOf(string userId, int shoppingListId)
        => context.ShoppingListItems.Where(item => item.ShoppingListId == shoppingListId
            && item.ShoppingList != null
            && item.ShoppingList.UserId == userId);

    private Task<ShoppingListItem?> FindCustomItemAsync(string userId, int id, string customName, int? unitId)
    {
        var normalizedName = customName.ToLower();

        return ItemsOf(userId, id).FirstOrDefaultAsync(existing => existing.IngredientId == null
            && existing.UnitId == unitId
            && existing.CustomName != null
            && existing.CustomName.ToLower() == normalizedName
            && existing.IsGenerated == false);
    }

    private Task<ShoppingListItem?> FindOwnedItemAsync(string userId, int itemId)
        => context.ShoppingListItems
            .Include(item => item.ShoppingList)
            .FirstOrDefaultAsync(item => item.Id == itemId && item.ShoppingList != null && item.ShoppingList.UserId == userId);

    private async Task<ServiceResult<ApiMessage>> RemoveItemsAsync(string userId, int id, bool onlyChecked, string successMessage)
    {
        if (!await OwnsListAsync(userId, id))
        {
            return ServiceResult<ApiMessage>.NotFound(ListNotFound);
        }

        var items = await ItemsOf(userId, id).Where(item => !onlyChecked || item.IsChecked).ToListAsync();
        context.ShoppingListItems.RemoveRange(items);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage(successMessage));
    }

    private async Task<ShoppingList> GetOrCreateListAsync(string userId, string? name = null)
    {
        var shoppingList = await context.ShoppingLists
            .Where(list => list.UserId == userId)
            .OrderBy(list => list.CreatedAt)
            .FirstOrDefaultAsync();

        if (shoppingList is not null)
        {
            return shoppingList;
        }

        shoppingList = new ShoppingList
        {
            UserId = userId,
            Name = name ?? $"Shopping List {DateTime.UtcNow:yyyy-MM-dd HH:mm}",
            CreatedAt = DateTime.UtcNow
        };

        context.ShoppingLists.Add(shoppingList);
        await context.SaveChangesAsync();

        return shoppingList;
    }

    /// <summary>
    /// Makes the generated items match the meal plan: updates quantities, adopts old items from before
    /// generated items were marked, adds new ones and removes generated items that are no longer needed.
    /// Items the user added by hand are never touched.
    /// </summary>
    private async Task SyncGeneratedItemsAsync(int shoppingListId, string userId, List<ShoppingListItem> items)
    {
        var existingItems = await ItemsOf(userId, shoppingListId).Where(item => item.IsGenerated == true).ToListAsync();
        var legacyItems = await ItemsOf(userId, shoppingListId).Where(item => item.IsGenerated == null).ToListAsync();

        foreach (var item in items)
        {
            var existingItem = existingItems.FirstOrDefault(existing =>
                existing.IngredientId == item.IngredientId && existing.UnitId == item.UnitId);

            if (existingItem is not null)
            {
                existingItem.Quantity = item.Quantity;
                continue;
            }

            var legacyItem = legacyItems.FirstOrDefault(legacy =>
                legacy.IngredientId == item.IngredientId && legacy.UnitId == item.UnitId);

            if (legacyItem is not null)
            {
                legacyItem.Quantity = item.Quantity;
                legacyItem.IsGenerated = true;
                existingItems.Add(legacyItem);
                legacyItems.Remove(legacyItem);
                continue;
            }

            item.ShoppingListId = shoppingListId;
            item.IsGenerated = true;
            context.ShoppingListItems.Add(item);
            existingItems.Add(item);
        }

        var itemsToRemove = existingItems
            .Where(existing => !items.Any(current =>
                current.IngredientId == existing.IngredientId && current.UnitId == existing.UnitId))
            .ToList();

        context.ShoppingListItems.RemoveRange(itemsToRemove);
    }

    private Task<ShoppingListResponseDto?> GetListDtoAsync(int id, string userId)
        => ProjectLists(context.ShoppingLists.Where(shoppingList => shoppingList.Id == id && shoppingList.UserId == userId))
            .FirstOrDefaultAsync();

    // Items are sorted by category name, then item name.
    private static IQueryable<ShoppingListResponseDto> ProjectLists(IQueryable<ShoppingList> lists) => lists
        .Select(shoppingList => new ShoppingListResponseDto
        {
            Id = shoppingList.Id,
            Name = shoppingList.Name,
            CreatedAt = shoppingList.CreatedAt,
            Items = shoppingList.Items
                .OrderBy(item => item.Ingredient != null && item.Ingredient.IngredientCategory != null
                    ? item.Ingredient.IngredientCategory.Name
                    : null)
                .ThenBy(item => item.Ingredient != null ? item.Ingredient.Name : item.CustomName)
                .Select(item => new ShoppingListItemResponseDto
                {
                    Id = item.Id,
                    IngredientId = item.IngredientId,
                    IngredientName = item.Ingredient != null ? item.Ingredient.Name : null,
                    CustomName = item.CustomName,
                    ItemName = item.Ingredient != null ? item.Ingredient.Name : item.CustomName,
                    IngredientCategoryId = item.Ingredient != null && item.Ingredient.IngredientCategory != null
                        ? item.Ingredient.IngredientCategory.Id
                        : null,
                    IngredientCategoryName = item.Ingredient != null && item.Ingredient.IngredientCategory != null
                        ? item.Ingredient.IngredientCategory.Name
                        : null,
                    Quantity = item.Quantity,
                    UnitId = item.UnitId,
                    UnitName = item.Unit != null ? item.Unit.Name : null,
                    UnitShortName = item.Unit != null ? item.Unit.ShortName : null,
                    IsChecked = item.IsChecked,
                    IsGenerated = item.IsGenerated == true
                })
                .ToList()
        });

    private Task<ShoppingListItemResponseDto?> GetItemDtoAsync(int itemId, string userId)
        => context.ShoppingListItems
            .Where(item => item.Id == itemId && item.ShoppingList != null && item.ShoppingList.UserId == userId)
            .Select(ToItemDto)
            .FirstOrDefaultAsync();
}
