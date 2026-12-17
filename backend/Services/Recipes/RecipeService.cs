using System.Linq.Expressions;
using MealApp.Data;
using MealApp.DTOs;
using MealApp.Models;
using Microsoft.EntityFrameworkCore;

namespace MealApp.Services.Recipes;

/// <summary>
/// Business rules for recipes and their ingredients, steps and tools.
/// Returns ServiceResult values; RecipeController only turns them into HTTP responses.
/// </summary>
public class RecipeService(ApplicationDbContext context, RecipeReadService reads)
{
    public const int MaxPreviewServings = 50;
    private const string RecipeNotFound = "Recipe not found.";

    private static readonly Expression<Func<Recipe, RecipeResponseDto>> ToRecipeDto = recipe => new RecipeResponseDto
    {
        Id = recipe.Id,
        Title = recipe.Title,
        Description = recipe.Description,
        ImageUrl = recipe.ImageUrl,
        PreparationTimeMinutes = recipe.PreparationTimeMinutes,
        CookingTimeMinutes = recipe.CookingTimeMinutes,
        Servings = recipe.Servings,
        CategoryId = recipe.CategoryId,
        CategoryName = recipe.Category != null ? recipe.Category.Name : null
    };

    private static readonly Expression<Func<RecipeIngredient, RecipeIngredientResponseDto>> ToRecipeIngredientDto =
        recipeIngredient => new RecipeIngredientResponseDto
        {
            Id = recipeIngredient.Id,
            RecipeId = recipeIngredient.RecipeId,
            IngredientId = recipeIngredient.IngredientId,
            IngredientName = recipeIngredient.Ingredient != null ? recipeIngredient.Ingredient.Name : null,
            Quantity = recipeIngredient.Quantity,
            UnitId = recipeIngredient.UnitId,
            UnitName = recipeIngredient.Unit != null ? recipeIngredient.Unit.Name : null,
            UnitShortName = recipeIngredient.Unit != null ? recipeIngredient.Unit.ShortName : null
        };

    // ---------- Recipes ----------

    public Task<List<RecipeResponseDto>> SearchAsync(string? search, int? categoryId)
        => reads.Search(search, categoryId).Select(ToRecipeDto).ToListAsync();

    public const int DefaultPageSize = 12;
    public const int MaxPageSize = 48;

    /// <summary>
    /// One page of recipes for the browse page: search, category and a limit on total time
    /// (preparation + cooking), sorted by title, by total time or newest first.
    /// </summary>
    public async Task<RecipePageResponseDto> BrowseAsync(RecipeBrowseOptions options, CancellationToken ct = default)
    {
        var query = reads.Search(options.Search, options.CategoryId);

        if (options.MaxTotalMinutes is > 0)
        {
            var maxMinutes = options.MaxTotalMinutes.Value;
            query = query.Where(recipe => recipe.PreparationTimeMinutes + recipe.CookingTimeMinutes <= maxMinutes);
        }

        var totalCount = await query.CountAsync(ct);
        var pageSize = Math.Clamp(options.PageSize ?? DefaultPageSize, 1, MaxPageSize);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)pageSize));
        var page = Math.Clamp(options.Page ?? 1, 1, totalPages);
        var sort = RecipeSortOrder.Normalize(options.Sort);

        // The Id at the end keeps the order stable, so no recipe appears on two pages.
        var ordered = sort switch
        {
            RecipeSortOrder.Quickest => query
                .OrderBy(recipe => recipe.PreparationTimeMinutes + recipe.CookingTimeMinutes)
                .ThenBy(recipe => recipe.Title)
                .ThenBy(recipe => recipe.Id),
            RecipeSortOrder.Newest => query.OrderByDescending(recipe => recipe.Id),
            _ => query.OrderBy(recipe => recipe.Title).ThenBy(recipe => recipe.Id)
        };

        var items = await ordered
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(ToRecipeDto)
            .ToListAsync(ct);

        return new RecipePageResponseDto
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            TotalPages = totalPages,
            Sort = sort
        };
    }

    public async Task<ServiceResult<RecipeResponseDto>> GetAsync(int id)
    {
        var recipe = await context.Recipes.Where(recipe => recipe.Id == id).Select(ToRecipeDto).FirstOrDefaultAsync();
        return recipe is null ? ServiceResult<RecipeResponseDto>.NotFound(RecipeNotFound) : ServiceResult<RecipeResponseDto>.Success(recipe);
    }

    public async Task<ServiceResult<RecipeDetailsResponseDto>> GetDetailsAsync(int id)
    {
        var recipe = await reads.GetDetailsAsync(id);
        return recipe is null
            ? ServiceResult<RecipeDetailsResponseDto>.NotFound(RecipeNotFound)
            : ServiceResult<RecipeDetailsResponseDto>.Success(recipe);
    }

    /// <summary>The recipe with every ingredient quantity scaled to the requested servings.</summary>
    public async Task<ServiceResult<RecipeDetailsResponseDto>> GetPreviewAsync(int id, int servings)
    {
        var servingsError = ValidateServings(servings);

        if (servingsError is not null)
        {
            return ServiceResult<RecipeDetailsResponseDto>.Invalid(servingsError);
        }

        // Scaled inside the database query, so rounding stays exactly as before.
        var recipe = await context.Recipes
            .Where(recipe => recipe.Id == id)
            .Select(recipe => new RecipeDetailsResponseDto
            {
                Id = recipe.Id,
                Title = recipe.Title,
                Description = recipe.Description,
                ImageUrl = recipe.ImageUrl,
                PreparationTimeMinutes = recipe.PreparationTimeMinutes,
                CookingTimeMinutes = recipe.CookingTimeMinutes,
                Servings = servings,
                CategoryId = recipe.CategoryId,
                CategoryName = recipe.Category != null ? recipe.Category.Name : null,
                Ingredients = recipe.RecipeIngredients
                    .OrderBy(recipeIngredient => recipeIngredient.Ingredient != null ? recipeIngredient.Ingredient.Name : null)
                    .Select(recipeIngredient => new RecipeDetailsIngredientResponseDto
                    {
                        IngredientId = recipeIngredient.IngredientId,
                        IngredientName = recipeIngredient.Ingredient != null ? recipeIngredient.Ingredient.Name : null,
                        Quantity = recipe.Servings > 0
                            ? recipeIngredient.Quantity * servings / recipe.Servings
                            : recipeIngredient.Quantity,
                        UnitId = recipeIngredient.UnitId,
                        UnitName = recipeIngredient.Unit != null ? recipeIngredient.Unit.Name : null,
                        UnitShortName = recipeIngredient.Unit != null ? recipeIngredient.Unit.ShortName : null
                    })
                    .ToList(),
                Steps = recipe.RecipeSteps
                    .OrderBy(step => step.StepNumber)
                    .Select(step => new RecipeStepResponseDto
                    {
                        Id = step.Id,
                        RecipeId = step.RecipeId,
                        StepNumber = step.StepNumber,
                        Instruction = step.Instruction
                    })
                    .ToList(),
                Tools = recipe.RecipeTools
                    .OrderBy(tool => tool.Name)
                    .Select(tool => new RecipeToolResponseDto { Id = tool.Id, RecipeId = tool.RecipeId, Name = tool.Name })
                    .ToList()
            })
            .FirstOrDefaultAsync();

        return recipe is null
            ? ServiceResult<RecipeDetailsResponseDto>.NotFound(RecipeNotFound)
            : ServiceResult<RecipeDetailsResponseDto>.Success(recipe);
    }

    /// <summary>The ingredients a shopping list would get for the requested servings.</summary>
    public async Task<ServiceResult<List<RecipeShoppingPreviewResponseDto>>> GetShoppingPreviewAsync(int id, int servings)
    {
        var servingsError = ValidateServings(servings);

        if (servingsError is not null)
        {
            return ServiceResult<List<RecipeShoppingPreviewResponseDto>>.Invalid(servingsError);
        }

        var recipe = await context.Recipes
            .Where(recipe => recipe.Id == id)
            .Select(recipe => new
            {
                Ingredients = recipe.RecipeIngredients
                    .OrderBy(recipeIngredient => recipeIngredient.Ingredient != null ? recipeIngredient.Ingredient.Name : null)
                    .Select(recipeIngredient => new RecipeShoppingPreviewResponseDto
                    {
                        IngredientName = recipeIngredient.Ingredient != null ? recipeIngredient.Ingredient.Name : null,
                        Quantity = recipe.Servings > 0
                            ? recipeIngredient.Quantity * servings / recipe.Servings
                            : recipeIngredient.Quantity,
                        UnitName = recipeIngredient.Unit != null ? recipeIngredient.Unit.Name : null,
                        UnitShortName = recipeIngredient.Unit != null ? recipeIngredient.Unit.ShortName : null
                    })
                    .ToList()
            })
            .FirstOrDefaultAsync();

        return recipe is null
            ? ServiceResult<List<RecipeShoppingPreviewResponseDto>>.NotFound(RecipeNotFound)
            : ServiceResult<List<RecipeShoppingPreviewResponseDto>>.Success(recipe.Ingredients);
    }

    public async Task<ServiceResult<RecipeResponseDto>> CreateAsync(CreateRecipeDto dto)
    {
        if (await TitleExistsAsync(dto.Title, exceptRecipeId: null))
        {
            return ServiceResult<RecipeResponseDto>.Invalid("Recipe title already exists.");
        }

        var category = await context.Categories.FindAsync(dto.CategoryId);

        if (category is null)
        {
            return ServiceResult<RecipeResponseDto>.Invalid("Category does not exist.");
        }

        var recipe = new Recipe
        {
            Title = dto.Title,
            Description = dto.Description,
            ImageUrl = dto.ImageUrl,
            PreparationTimeMinutes = dto.PreparationTimeMinutes,
            CookingTimeMinutes = dto.CookingTimeMinutes,
            Servings = dto.Servings,
            CategoryId = dto.CategoryId
        };

        context.Recipes.Add(recipe);
        await context.SaveChangesAsync();

        return ServiceResult<RecipeResponseDto>.Success(ToDto(recipe, category.Name));
    }

    public async Task<ServiceResult<RecipeResponseDto>> UpdateAsync(int id, UpdateRecipeDto dto)
    {
        var recipe = await context.Recipes.FindAsync(id);

        if (recipe is null)
        {
            return ServiceResult<RecipeResponseDto>.NotFound(RecipeNotFound);
        }

        if (await TitleExistsAsync(dto.Title, exceptRecipeId: id))
        {
            return ServiceResult<RecipeResponseDto>.Invalid("Recipe title already exists.");
        }

        var category = await context.Categories.FindAsync(dto.CategoryId);

        if (category is null)
        {
            return ServiceResult<RecipeResponseDto>.Invalid("Category does not exist.");
        }

        recipe.Title = dto.Title;
        recipe.Description = dto.Description;
        recipe.ImageUrl = dto.ImageUrl;
        recipe.PreparationTimeMinutes = dto.PreparationTimeMinutes;
        recipe.CookingTimeMinutes = dto.CookingTimeMinutes;
        recipe.Servings = dto.Servings;
        recipe.CategoryId = dto.CategoryId;

        await context.SaveChangesAsync();

        return ServiceResult<RecipeResponseDto>.Success(ToDto(recipe, category.Name));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteAsync(int id)
    {
        var recipe = await context.Recipes.FindAsync(id);

        if (recipe is null)
        {
            return ServiceResult<ApiMessage>.NotFound(RecipeNotFound);
        }

        context.Recipes.Remove(recipe);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Recipe deleted successfully."));
    }

    // ---------- Ingredients of a recipe ----------

    public async Task<ServiceResult<List<RecipeIngredientResponseDto>>> GetIngredientsAsync(int recipeId)
    {
        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<List<RecipeIngredientResponseDto>>.NotFound(RecipeNotFound);
        }

        var ingredients = await context.RecipeIngredients
            .Where(recipeIngredient => recipeIngredient.RecipeId == recipeId)
            .Select(ToRecipeIngredientDto)
            .ToListAsync();

        return ServiceResult<List<RecipeIngredientResponseDto>>.Success(ingredients);
    }

    public async Task<ServiceResult<RecipeIngredientResponseDto?>> AddIngredientAsync(int recipeId, CreateRecipeIngredientDto dto)
    {
        if (dto.Quantity <= 0)
        {
            return ServiceResult<RecipeIngredientResponseDto?>.Invalid("Quantity must be greater than zero.");
        }

        if (await IngredientAlreadyInRecipeAsync(recipeId, dto.IngredientId, exceptRecipeIngredientId: null))
        {
            return ServiceResult<RecipeIngredientResponseDto?>.Invalid("Ingredient already exists in this recipe.");
        }

        var referenceError = await ValidateIngredientReferencesAsync<RecipeIngredientResponseDto?>(recipeId, dto.IngredientId, dto.UnitId);

        if (referenceError is not null)
        {
            return referenceError;
        }

        var recipeIngredient = new RecipeIngredient
        {
            RecipeId = recipeId,
            IngredientId = dto.IngredientId,
            Quantity = dto.Quantity,
            UnitId = dto.UnitId
        };

        context.RecipeIngredients.Add(recipeIngredient);
        await context.SaveChangesAsync();

        return ServiceResult<RecipeIngredientResponseDto?>.Success(await GetRecipeIngredientDtoAsync(recipeIngredient.Id));
    }

    public async Task<ServiceResult<RecipeIngredientResponseDto?>> UpdateIngredientAsync(
        int recipeId,
        int recipeIngredientId,
        UpdateRecipeIngredientDto dto)
    {
        var recipeIngredient = await context.RecipeIngredients
            .FirstOrDefaultAsync(item => item.Id == recipeIngredientId && item.RecipeId == recipeId);

        if (recipeIngredient is null)
        {
            return ServiceResult<RecipeIngredientResponseDto?>.NotFound("Recipe ingredient not found.");
        }

        if (dto.Quantity <= 0)
        {
            return ServiceResult<RecipeIngredientResponseDto?>.Invalid("Quantity must be greater than zero.");
        }

        if (await IngredientAlreadyInRecipeAsync(recipeId, dto.IngredientId, exceptRecipeIngredientId: recipeIngredientId))
        {
            return ServiceResult<RecipeIngredientResponseDto?>.Invalid("Ingredient already exists in this recipe.");
        }

        var referenceError = await ValidateIngredientReferencesAsync<RecipeIngredientResponseDto?>(recipeId, dto.IngredientId, dto.UnitId);

        if (referenceError is not null)
        {
            return referenceError;
        }

        recipeIngredient.IngredientId = dto.IngredientId;
        recipeIngredient.Quantity = dto.Quantity;
        recipeIngredient.UnitId = dto.UnitId;

        await context.SaveChangesAsync();

        return ServiceResult<RecipeIngredientResponseDto?>.Success(await GetRecipeIngredientDtoAsync(recipeIngredient.Id));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteIngredientAsync(int recipeId, int recipeIngredientId)
    {
        var recipeIngredient = await context.RecipeIngredients
            .FirstOrDefaultAsync(item => item.Id == recipeIngredientId && item.RecipeId == recipeId);

        if (recipeIngredient is null)
        {
            return ServiceResult<ApiMessage>.NotFound("Recipe ingredient not found.");
        }

        context.RecipeIngredients.Remove(recipeIngredient);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Recipe ingredient deleted successfully."));
    }

    // ---------- Steps ----------

    public async Task<ServiceResult<List<RecipeStepResponseDto>>> GetStepsAsync(int recipeId)
    {
        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<List<RecipeStepResponseDto>>.NotFound(RecipeNotFound);
        }

        var steps = await context.RecipeSteps
            .Where(step => step.RecipeId == recipeId)
            .OrderBy(step => step.StepNumber)
            .Select(step => new RecipeStepResponseDto
            {
                Id = step.Id,
                RecipeId = step.RecipeId,
                StepNumber = step.StepNumber,
                Instruction = step.Instruction
            })
            .ToListAsync();

        return ServiceResult<List<RecipeStepResponseDto>>.Success(steps);
    }

    public async Task<ServiceResult<RecipeStepResponseDto>> AddStepAsync(int recipeId, CreateRecipeStepDto dto)
    {
        if (dto.StepNumber <= 0)
        {
            return ServiceResult<RecipeStepResponseDto>.Invalid("Step number must be greater than zero.");
        }

        if (await StepNumberTakenAsync(recipeId, dto.StepNumber, exceptStepId: null))
        {
            return ServiceResult<RecipeStepResponseDto>.Invalid("Step number already exists in this recipe.");
        }

        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<RecipeStepResponseDto>.NotFound(RecipeNotFound);
        }

        var step = new RecipeStep { RecipeId = recipeId, StepNumber = dto.StepNumber, Instruction = dto.Instruction };
        context.RecipeSteps.Add(step);
        await context.SaveChangesAsync();

        return ServiceResult<RecipeStepResponseDto>.Success(ToDto(step));
    }

    public async Task<ServiceResult<RecipeStepResponseDto>> UpdateStepAsync(int recipeId, int stepId, UpdateRecipeStepDto dto)
    {
        var step = await context.RecipeSteps.FirstOrDefaultAsync(item => item.Id == stepId && item.RecipeId == recipeId);

        if (step is null)
        {
            return ServiceResult<RecipeStepResponseDto>.NotFound("Recipe step not found.");
        }

        if (dto.StepNumber <= 0)
        {
            return ServiceResult<RecipeStepResponseDto>.Invalid("Step number must be greater than zero.");
        }

        if (await StepNumberTakenAsync(recipeId, dto.StepNumber, exceptStepId: stepId))
        {
            return ServiceResult<RecipeStepResponseDto>.Invalid("Step number already exists in this recipe.");
        }

        step.StepNumber = dto.StepNumber;
        step.Instruction = dto.Instruction;
        await context.SaveChangesAsync();

        return ServiceResult<RecipeStepResponseDto>.Success(ToDto(step));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteStepAsync(int recipeId, int stepId)
    {
        var step = await context.RecipeSteps.FirstOrDefaultAsync(item => item.Id == stepId && item.RecipeId == recipeId);

        if (step is null)
        {
            return ServiceResult<ApiMessage>.NotFound("Recipe step not found.");
        }

        context.RecipeSteps.Remove(step);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Recipe step deleted successfully."));
    }

    // ---------- Tools ----------

    public async Task<ServiceResult<List<RecipeToolResponseDto>>> GetToolsAsync(int recipeId)
    {
        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<List<RecipeToolResponseDto>>.NotFound(RecipeNotFound);
        }

        var tools = await context.RecipeTools
            .Where(tool => tool.RecipeId == recipeId)
            .Select(tool => new RecipeToolResponseDto { Id = tool.Id, RecipeId = tool.RecipeId, Name = tool.Name })
            .ToListAsync();

        return ServiceResult<List<RecipeToolResponseDto>>.Success(tools);
    }

    public async Task<ServiceResult<RecipeToolResponseDto>> AddToolAsync(int recipeId, CreateRecipeToolDto dto)
    {
        if (await ToolNameTakenAsync(recipeId, dto.Name, exceptToolId: null))
        {
            return ServiceResult<RecipeToolResponseDto>.Invalid("Tool already exists in this recipe.");
        }

        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<RecipeToolResponseDto>.NotFound(RecipeNotFound);
        }

        var tool = new RecipeTool { RecipeId = recipeId, Name = dto.Name };
        context.RecipeTools.Add(tool);
        await context.SaveChangesAsync();

        return ServiceResult<RecipeToolResponseDto>.Success(ToDto(tool));
    }

    public async Task<ServiceResult<RecipeToolResponseDto>> UpdateToolAsync(int recipeId, int toolId, UpdateRecipeToolDto dto)
    {
        var tool = await context.RecipeTools.FirstOrDefaultAsync(item => item.Id == toolId && item.RecipeId == recipeId);

        if (tool is null)
        {
            return ServiceResult<RecipeToolResponseDto>.NotFound("Recipe tool not found.");
        }

        if (await ToolNameTakenAsync(recipeId, dto.Name, exceptToolId: toolId))
        {
            return ServiceResult<RecipeToolResponseDto>.Invalid("Tool already exists in this recipe.");
        }

        tool.Name = dto.Name;
        await context.SaveChangesAsync();

        return ServiceResult<RecipeToolResponseDto>.Success(ToDto(tool));
    }

    public async Task<ServiceResult<ApiMessage>> DeleteToolAsync(int recipeId, int toolId)
    {
        var tool = await context.RecipeTools.FirstOrDefaultAsync(item => item.Id == toolId && item.RecipeId == recipeId);

        if (tool is null)
        {
            return ServiceResult<ApiMessage>.NotFound("Recipe tool not found.");
        }

        context.RecipeTools.Remove(tool);
        await context.SaveChangesAsync();

        return ServiceResult<ApiMessage>.Success(new ApiMessage("Recipe tool deleted successfully."));
    }

    // ---------- Rules ----------

    /// <summary>Servings must be between 1 and MaxPreviewServings; returns the error text or null.</summary>
    public static string? ValidateServings(int servings) => servings switch
    {
        <= 0 => "Servings must be greater than zero.",
        > MaxPreviewServings => $"Servings cannot be greater than {MaxPreviewServings}.",
        _ => null
    };

    private Task<bool> RecipeExistsAsync(int recipeId) => context.Recipes.AnyAsync(recipe => recipe.Id == recipeId);

    private Task<bool> TitleExistsAsync(string title, int? exceptRecipeId) => context.Recipes
        .AnyAsync(recipe => recipe.Id != exceptRecipeId && recipe.Title.ToLower() == title.ToLower());

    private Task<bool> IngredientAlreadyInRecipeAsync(int recipeId, int ingredientId, int? exceptRecipeIngredientId) =>
        context.RecipeIngredients.AnyAsync(item => item.RecipeId == recipeId
            && item.Id != exceptRecipeIngredientId
            && item.IngredientId == ingredientId);

    private Task<bool> StepNumberTakenAsync(int recipeId, int stepNumber, int? exceptStepId) =>
        context.RecipeSteps.AnyAsync(step => step.RecipeId == recipeId
            && step.Id != exceptStepId
            && step.StepNumber == stepNumber);

    private Task<bool> ToolNameTakenAsync(int recipeId, string name, int? exceptToolId) =>
        context.RecipeTools.AnyAsync(tool => tool.RecipeId == recipeId
            && tool.Id != exceptToolId
            && tool.Name.ToLower() == name.ToLower());

    // The recipe must exist (404); the ingredient and unit must exist (400).
    private async Task<ServiceResult<T>?> ValidateIngredientReferencesAsync<T>(int recipeId, int ingredientId, int unitId)
    {
        if (!await RecipeExistsAsync(recipeId))
        {
            return ServiceResult<T>.NotFound(RecipeNotFound);
        }

        if (!await context.Ingredients.AnyAsync(ingredient => ingredient.Id == ingredientId))
        {
            return ServiceResult<T>.Invalid("Ingredient does not exist.");
        }

        if (!await context.Units.AnyAsync(unit => unit.Id == unitId))
        {
            return ServiceResult<T>.Invalid("Unit does not exist.");
        }

        return null;
    }

    private Task<RecipeIngredientResponseDto?> GetRecipeIngredientDtoAsync(int recipeIngredientId) => context.RecipeIngredients
        .Where(recipeIngredient => recipeIngredient.Id == recipeIngredientId)
        .Select(ToRecipeIngredientDto)
        .FirstOrDefaultAsync();

    private static RecipeResponseDto ToDto(Recipe recipe, string? categoryName) => new()
    {
        Id = recipe.Id,
        Title = recipe.Title,
        Description = recipe.Description,
        ImageUrl = recipe.ImageUrl,
        PreparationTimeMinutes = recipe.PreparationTimeMinutes,
        CookingTimeMinutes = recipe.CookingTimeMinutes,
        Servings = recipe.Servings,
        CategoryId = recipe.CategoryId,
        CategoryName = categoryName
    };

    private static RecipeStepResponseDto ToDto(RecipeStep step) => new()
    {
        Id = step.Id,
        RecipeId = step.RecipeId,
        StepNumber = step.StepNumber,
        Instruction = step.Instruction
    };

    private static RecipeToolResponseDto ToDto(RecipeTool tool) => new() { Id = tool.Id, RecipeId = tool.RecipeId, Name = tool.Name };
}
