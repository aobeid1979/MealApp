using MealApp.Data;
using MealApp.Middleware;
using MealApp.Models;
using MealApp.Services;
using MealApp.Services.Import;
using MealApp.Services.AgentTools;
using MealApp.Services.Agent;
using MealApp.Services.AgentActions;
using MealApp.Services.Email;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using System.Security.Claims;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);
const string FrontendCorsPolicy = "FrontendCorsPolicy";
builder.Services.Configure<DataProtectionTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromHours(1));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0, AutoReplenishment = true
        }));
    options.AddPolicy("password", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5, Window = TimeSpan.FromMinutes(1), QueueLimit = 0, AutoReplenishment = true
        }));
});
builder.Services.AddHttpClient<IPasswordResetSender, BrevoPasswordResetSender>(client => client.Timeout = TimeSpan.FromSeconds(15))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddHttpClient<IAccountEmailSender, BrevoAccountEmailSender>(client => client.Timeout = TimeSpan.FromSeconds(15))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

ValidateProductionConfiguration(builder.Configuration, builder.Environment);

// Add services to the container.

builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var invalidEntries = context.ModelState
                .Where(entry => entry.Value?.Errors.Count > 0)
                .Select(entry => (
                    Field: ValidationFieldName.FromModelStateKey(entry.Key),
                    Messages: entry.Value!.Errors
                        .Select(error => string.IsNullOrWhiteSpace(error.ErrorMessage) ? "Invalid request." : error.ErrorMessage)
                        .ToList()))
                .ToList();

            var response = new ApiResponse
            {
                IsSuccess = false,
                StatusCode = StatusCodes.Status400BadRequest,
                ErrorMessages = invalidEntries.SelectMany(entry => entry.Messages).Distinct().ToList(),
                ValidationErrors = ValidationFieldName.Group(invalidEntries)
            };

            return new BadRequestObjectResult(response);
        };
    });
builder.Services.AddScoped<DataImportService>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<RecipeReadService>();
builder.Services.AddScoped<MealApp.Services.Recipes.RecipeService>();
builder.Services.AddScoped<MealApp.Services.ShoppingLists.ShoppingListService>();
builder.Services.AddSingleton<ToolRegistry>();
builder.Services.AddScoped<AgentToolExecutor>();
builder.Services.AddSingleton<AgentToolPolicy>();
builder.Services.AddSingleton<IPendingActionStore, InMemoryPendingActionStore>();
builder.Services.AddScoped<AgentActionService>();
builder.Services.Configure<AgentOptions>(builder.Configuration.GetSection("Agent"));
builder.Services.AddHttpClient<IAgentModelClient, OllamaModelClient>(client => client.Timeout = Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.Configure<MealApp.Services.WebSearch.WebSearchOptions>(builder.Configuration.GetSection("Agent:WebSearch"));
builder.Services.AddHttpClient<MealApp.Services.WebSearch.IWebSearchClient, MealApp.Services.WebSearch.OllamaWebSearchClient>(client => client.Timeout = Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddScoped<AgentChatService>();
builder.Services.AddScoped<AgentConversationService>();
var emailProvider = builder.Configuration["EmailVerification:Provider"] ?? "Console";
builder.Services.AddHttpClient<ISupportEmailSender, BrevoSupportEmailSender>(client =>
    client.Timeout = TimeSpan.FromSeconds(15))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
if (emailProvider.Equals("Brevo", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddOptions<BrevoEmailOptions>()
        .Bind(builder.Configuration.GetSection("Brevo"))
        .ValidateDataAnnotations()
        .ValidateOnStart();
    builder.Services.AddHttpClient<IVerificationCodeSender, BrevoVerificationCodeSender>(client =>
        client.Timeout = TimeSpan.FromSeconds(15))
        .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
}
else if (emailProvider.Equals("Console", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddScoped<IVerificationCodeSender, ConsoleVerificationCodeSender>();
}
else
{
    throw new InvalidOperationException("EmailVerification:Provider must be Console or Brevo.");
}
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sqlOptions =>
        {
            sqlOptions.EnableRetryOnFailure(
                maxRetryCount: 6,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorNumbersToAdd: [40613]);
        }));
builder.Services.AddCors(options =>
{
    options.AddPolicy(FrontendCorsPolicy, policy =>
    {
        var allowedOrigins = builder.Configuration
            .GetSection("Cors:AllowedOrigins")
            .Get<string[]>() ?? [];

        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});
builder.Services.AddIdentity<ApplicationUser, IdentityRole>(options =>
    {
        // Email verification is handled by AuthController (6-digit code), controlled by
        // the "EmailVerification:Enabled" setting, not by SignInManager.
        options.SignIn.RequireConfirmedEmail = false;
        options.User.RequireUniqueEmail = true;
        options.Lockout.AllowedForNewUsers = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    })
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders();

var jwtSecret = builder.Configuration["Jwt:Secret"];

if (string.IsNullOrWhiteSpace(jwtSecret))
{
    throw new InvalidOperationException(
        "Jwt:Secret is not configured. Set it with .NET User Secrets or the Jwt__Secret environment variable.");
}

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ClockSkew = TimeSpan.Zero,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtSecret))
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var stamp = context.Principal?.FindFirstValue("security_stamp");
                var manager = context.HttpContext.RequestServices.GetRequiredService<UserManager<ApplicationUser>>();
                var user = id is null ? null : await manager.FindByIdAsync(id);
                if (user is null || string.IsNullOrEmpty(stamp) || stamp != user.SecurityStamp)
                    context.Fail("This session is no longer valid. Sign in again.");
            }
        };
    });

// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    // Swashbuckle 10+ no longer adds a default "v1" document; without it /swagger/v1/swagger.json answers 404.
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "MealApp API", Version = "v1" });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT token."
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecuritySchemeReference("Bearer", document),
            []
        }
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    // In local development, create any missing tables (for example the Agent conversation
    // tables) before the app uses them. Production databases are still migrated manually.
    if (app.Environment.IsDevelopment())
    {
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        if (dbContext.Database.IsRelational())
        {
            await dbContext.Database.MigrateAsync();
        }
    }

    await RoleSeeder.SeedRolesAsync(scope.ServiceProvider);
    await AdminSeeder.SeedDefaultAdminAsync(scope.ServiceProvider);
    await SampleDataSeeder.SeedAsync(scope.ServiceProvider);
}

// Configure the HTTP request pipeline.
app.UseMiddleware<GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    // An absolute path, so the page finds the document whether it is opened as /swagger or /swagger/.
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/swagger/v1/swagger.json", "MealApp API v1"));
}

app.UseHttpsRedirection();

app.UseStatusCodePages(async statusCodeContext =>
{
    var httpContext = statusCodeContext.HttpContext;
    var response = httpContext.Response;

    if (response.HasStarted || response.StatusCode < 400)
    {
        return;
    }

    var message = response.StatusCode switch
    {
        StatusCodes.Status401Unauthorized => "Unauthorized.",
        StatusCodes.Status403Forbidden => "Forbidden.",
        StatusCodes.Status404NotFound => "Not found.",
        StatusCodes.Status429TooManyRequests => "Too many attempts. Please wait a minute and try again.",
        _ => "An error occurred."
    };

    response.ContentType = "application/json";

    await response.WriteAsJsonAsync(new ApiResponse
    {
        IsSuccess = false,
        StatusCode = response.StatusCode,
        ErrorMessages = [message]
    });
});

app.UseCors(FrontendCorsPolicy);

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();

app.Run();

static void ValidateProductionConfiguration(IConfiguration configuration, IWebHostEnvironment environment)
{
    if (!environment.IsProduction())
    {
        return;
    }

    string[] requiredEnvironmentVariables =
    [
        "ConnectionStrings__DefaultConnection",
        "Jwt__Secret",
        "Jwt__Issuer",
        "Jwt__Audience",
        "AdminUser__Email",
        "AdminUser__Password",
        "Cors__AllowedOrigins__0",
        "SeedSampleData"
    ];

    foreach (var variableName in requiredEnvironmentVariables)
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(variableName)))
        {
            throw new InvalidOperationException(
                $"{variableName} is not configured. Set it as a production environment variable.");
        }
    }

    var requiredValues = new Dictionary<string, string?>
    {
        ["ConnectionStrings:DefaultConnection"] = configuration.GetConnectionString("DefaultConnection"),
        ["Jwt:Secret"] = configuration["Jwt:Secret"],
        ["Jwt:Issuer"] = configuration["Jwt:Issuer"],
        ["Jwt:Audience"] = configuration["Jwt:Audience"],
        ["AdminUser:Email"] = configuration["AdminUser:Email"],
        ["AdminUser:Password"] = configuration["AdminUser:Password"]
    };

    foreach (var requiredValue in requiredValues)
    {
        if (string.IsNullOrWhiteSpace(requiredValue.Value))
        {
            throw new InvalidOperationException(
                $"{requiredValue.Key} is not configured. Set it with a production environment variable.");
        }
    }

    var connectionString = configuration.GetConnectionString("DefaultConnection")!;

    if (connectionString.Contains("(localdb)", StringComparison.OrdinalIgnoreCase)
        || connectionString.Contains("mssqllocaldb", StringComparison.OrdinalIgnoreCase))
    {
        throw new InvalidOperationException(
            "ConnectionStrings:DefaultConnection must not use LocalDB in Production.");
    }

    var allowedOrigins = configuration
        .GetSection("Cors:AllowedOrigins")
        .Get<string[]>() ?? [];

    if (allowedOrigins.Length == 0 || allowedOrigins.Any(string.IsNullOrWhiteSpace))
    {
        throw new InvalidOperationException(
            "Cors:AllowedOrigins is not configured. Set Cors__AllowedOrigins__0 to the production frontend URL.");
    }

    if (!configuration.GetSection("SeedSampleData").Exists())
    {
        throw new InvalidOperationException(
            "SeedSampleData is not configured. Set SeedSampleData to false unless sample data is intentionally needed.");
    }
}

public partial class Program
{
}
