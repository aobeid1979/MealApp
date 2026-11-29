using System.Security.Claims;
using MealApp.DTOs;
using MealApp.Services;
using MealApp.Services.ShoppingLists;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MealApp.Controllers;

/// <summary>HTTP endpoints for the signed-in user's shopping list. The rules live in ShoppingListService.</summary>
[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ShoppingListController(ShoppingListService shoppingLists) : ApiControllerBase
{
    [HttpPost("generate")]
    public Task<IActionResult> Generate([FromQuery] DateTime? from, [FromQuery] DateTime? to)
        => ForUser(userId => shoppingLists.GenerateAsync(userId, from, to));

    [HttpPost("generate-selected")]
    public Task<IActionResult> GenerateSelected(GenerateSelectedShoppingListDto generateSelectedShoppingListDto)
        => ForUser(userId => shoppingLists.GenerateSelectedAsync(userId, generateSelectedShoppingListDto));

    [HttpGet("my")]
    public async Task<IActionResult> GetMyShoppingLists()
    {
        var userId = GetCurrentUserId();
        return userId is null ? Unauthorized() : Ok(await shoppingLists.GetMyListsAsync(userId));
    }

    [HttpGet("{id}")]
    public Task<IActionResult> GetById(int id) => ForUser(userId => shoppingLists.GetAsync(userId, id));

    [HttpGet("{id}/grouped")]
    public Task<IActionResult> GetGrouped(int id) => ForUser(userId => shoppingLists.GetGroupedAsync(userId, id));

    [HttpPut("{id}")]
    public Task<IActionResult> Rename(int id, UpdateShoppingListDto updateShoppingListDto)
        => ForUser(userId => shoppingLists.RenameAsync(userId, id, updateShoppingListDto));

    [HttpDelete("{id}")]
    public Task<IActionResult> Delete(int id) => ForUser(userId => shoppingLists.DeleteAsync(userId, id));

    [HttpDelete("{id}/checked-items")]
    public Task<IActionResult> ClearCheckedItems(int id) => ForUser(userId => shoppingLists.ClearCheckedItemsAsync(userId, id));

    [HttpDelete("{id}/items")]
    public Task<IActionResult> ClearItems(int id) => ForUser(userId => shoppingLists.ClearItemsAsync(userId, id));

    [HttpPatch("{id}/items/check-state")]
    public Task<IActionResult> UpdateItemsCheckState(int id, UpdateShoppingListItemsCheckStateDto updateShoppingListItemsCheckStateDto)
        => ForUser(userId => shoppingLists.SetAllCheckedAsync(userId, id, updateShoppingListItemsCheckStateDto.IsChecked));

    [HttpPost("{id}/items")]
    public Task<IActionResult> AddItem(int id, CreateShoppingListItemDto createShoppingListItemDto)
        => ForUser(userId => shoppingLists.AddItemAsync(userId, id, createShoppingListItemDto));

    [HttpPatch("items/{itemId}/toggle")]
    public Task<IActionResult> ToggleItem(int itemId) => ForUser(userId => shoppingLists.ToggleItemAsync(userId, itemId));

    [HttpPut("items/{itemId}")]
    public Task<IActionResult> UpdateItem(int itemId, UpdateShoppingListItemDto updateShoppingListItemDto)
        => ForUser(userId => shoppingLists.UpdateItemAsync(userId, itemId, updateShoppingListItemDto));

    [HttpDelete("items/{itemId}")]
    public Task<IActionResult> DeleteItem(int itemId) => ForUser(userId => shoppingLists.DeleteItemAsync(userId, itemId));

    private string? GetCurrentUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // Runs the operation for the signed-in user and turns its outcome into the standard response.
    private async Task<IActionResult> ForUser<T>(Func<string, Task<ServiceResult<T>>> operation)
    {
        var userId = GetCurrentUserId();
        return userId is null ? Unauthorized() : FromResult(await operation(userId));
    }
}
