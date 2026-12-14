using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using MealApp.Models;

namespace MealApp.Tests;

public class ValidationResponseTests
{
    [Fact]
    public async Task InvalidRegistration_ReturnsMessagesPerField()
    {
        await using var factory = new MealAppApiFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            firstName = "",
            lastName = "Test",
            email = "not-an-email",
            password = "Secret123!"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = document.RootElement;
        Assert.False(root.GetProperty("isSuccess").GetBoolean());
        Assert.NotEmpty(root.GetProperty("errorMessages").EnumerateArray());

        var fields = root.GetProperty("validationErrors");
        Assert.True(fields.TryGetProperty("firstName", out _));
        Assert.True(fields.TryGetProperty("email", out _));
        Assert.Equal("Date of birth is required.", fields.GetProperty("dateOfBirth")[0].GetString());
    }

    [Fact]
    public async Task ErrorsThatAreNotValidation_DoNotIncludeFieldMessages()
    {
        await using var factory = new MealAppApiFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@example.com", password = "Wrong123!" });

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.False(document.RootElement.TryGetProperty("validationErrors", out _));
    }

    [Theory]
    [InlineData("Email", "email")]
    [InlineData("$.dateOfBirth", "dateOfBirth")]
    [InlineData("Items[0].Name", "items[0].name")]
    [InlineData("$", null)]
    [InlineData("", null)]
    public void ModelStateKeys_BecomeJsonFieldNames(string key, string? expected)
    {
        Assert.Equal(expected, ValidationFieldName.FromModelStateKey(key));
    }
}
