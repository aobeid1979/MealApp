using Microsoft.Extensions.DependencyInjection;
using Swashbuckle.AspNetCore.Swagger;

namespace MealApp.Tests;

public class RuntimeUpgradeTests
{
    [Fact]
    public void SwaggerDocumentIncludesAccountRoutesAndBearerSecurity()
    {
        using var factory = new MealAppApiFactory();
        using var scope = factory.Services.CreateScope();
        var document = scope.ServiceProvider.GetRequiredService<ISwaggerProvider>().GetSwagger("v1");
        Assert.Contains(document.Paths.Keys, path => string.Equals(path, "/api/auth/login", StringComparison.OrdinalIgnoreCase));
        Assert.Contains("/api/account", document.Paths.Keys);
        Assert.Contains("/api/auth/reset-password", document.Paths.Keys);
        Assert.Contains("Bearer", document.Components!.SecuritySchemes!.Keys);
        Assert.NotEmpty(document.Security!);
    }
}
