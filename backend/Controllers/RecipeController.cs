using MealApp.DTOs;
using MealApp.Services.Recipes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MealApp.Controllers;

/// <summary>HTTP endpoints for recipes. The rules live in RecipeService.</summary>
[ApiController]
[Route("api/[controller]")]
public class RecipeController(RecipeService recipes) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? categoryId, [FromQuery] string? search)
        => Ok(await recipes.SearchAsync(search, categoryId));

    /// <summary>
    /// One page of recipes for browsing. sort: "title" (default), "quickest" or "newest".
    /// maxTotalMinutes limits preparation + cooking time. Out-of-range values are corrected.
    /// </summary>
    [HttpGet("browse")]
    public async Task<IActionResult> Browse(
        [FromQuery] string? search,
        [FromQuery] int? categoryId,
        [FromQuery] int? maxTotalMinutes,
        [FromQuery] string? sort,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
        => Ok(await recipes.BrowseAsync(new RecipeBrowseOptions(search, categoryId, maxTotalMinutes, sort, page, pageSize), ct));

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id) => FromResult(await recipes.GetAsync(id));

    [HttpGet("{id}/details")]
    public async Task<IActionResult> GetDetails(int id) => FromResult(await recipes.GetDetailsAsync(id));

    [HttpGet("{id}/preview")]
    public async Task<IActionResult> GetPreview(int id, [FromQuery] int servings)
        => FromResult(await recipes.GetPreviewAsync(id, servings));

    [HttpGet("{id}/shopping-preview")]
    public async Task<IActionResult> GetShoppingPreview(int id, [FromQuery] int servings)
        => FromResult(await recipes.GetShoppingPreviewAsync(id, servings));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Create(CreateRecipeDto createRecipeDto)
        => CreatedFromResult(await recipes.CreateAsync(createRecipeDto), nameof(GetById), recipe => new { id = recipe.Id });

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Update(int id, UpdateRecipeDto updateRecipeDto)
        => FromResult(await recipes.UpdateAsync(id, updateRecipeDto));

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id) => FromResult(await recipes.DeleteAsync(id));

    [HttpGet("{recipeId}/ingredients")]
    public async Task<IActionResult> GetIngredients(int recipeId) => FromResult(await recipes.GetIngredientsAsync(recipeId));

    [HttpPost("{recipeId}/ingredients")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AddIngredient(int recipeId, CreateRecipeIngredientDto createRecipeIngredientDto)
        => FromResult(await recipes.AddIngredientAsync(recipeId, createRecipeIngredientDto));

    [HttpPut("{recipeId}/ingredients/{recipeIngredientId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateIngredient(
        int recipeId,
        int recipeIngredientId,
        UpdateRecipeIngredientDto updateRecipeIngredientDto)
        => FromResult(await recipes.UpdateIngredientAsync(recipeId, recipeIngredientId, updateRecipeIngredientDto));

    [HttpDelete("{recipeId}/ingredients/{recipeIngredientId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteIngredient(int recipeId, int recipeIngredientId)
        => FromResult(await recipes.DeleteIngredientAsync(recipeId, recipeIngredientId));

    [HttpGet("{recipeId}/steps")]
    public async Task<IActionResult> GetSteps(int recipeId) => FromResult(await recipes.GetStepsAsync(recipeId));

    [HttpPost("{recipeId}/steps")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AddStep(int recipeId, CreateRecipeStepDto createRecipeStepDto)
        => FromResult(await recipes.AddStepAsync(recipeId, createRecipeStepDto));

    [HttpPut("{recipeId}/steps/{stepId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateStep(int recipeId, int stepId, UpdateRecipeStepDto updateRecipeStepDto)
        => FromResult(await recipes.UpdateStepAsync(recipeId, stepId, updateRecipeStepDto));

    [HttpDelete("{recipeId}/steps/{stepId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteStep(int recipeId, int stepId) => FromResult(await recipes.DeleteStepAsync(recipeId, stepId));

    [HttpGet("{recipeId}/tools")]
    public async Task<IActionResult> GetTools(int recipeId) => FromResult(await recipes.GetToolsAsync(recipeId));

    [HttpPost("{recipeId}/tools")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AddTool(int recipeId, CreateRecipeToolDto createRecipeToolDto)
        => FromResult(await recipes.AddToolAsync(recipeId, createRecipeToolDto));

    [HttpPut("{recipeId}/tools/{toolId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateTool(int recipeId, int toolId, UpdateRecipeToolDto updateRecipeToolDto)
        => FromResult(await recipes.UpdateToolAsync(recipeId, toolId, updateRecipeToolDto));

    [HttpDelete("{recipeId}/tools/{toolId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteTool(int recipeId, int toolId) => FromResult(await recipes.DeleteToolAsync(recipeId, toolId));
}
