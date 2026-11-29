using Microsoft.Extensions.DependencyInjection;
using Swashbuckle.AspNetCore.Swagger;

namespace MealApp.Tests;

/// <summary>The Swagger page needs the "v1" document; this fails if it can no longer be built.</summary>
public class SwaggerDocumentTests
{
    [Fact]
    public void SwaggerDocument_V1_CanBeGenerated()
    {
        using var factory = new MealAppApiFactory();
        var provider = factory.Services.GetRequiredService<ISwaggerProvider>();

        var document = provider.GetSwagger("v1");

        Assert.NotEmpty(document.Paths);
    }
}
