using MealApp.Models;
using MealApp.Services;
using Microsoft.AspNetCore.Mvc;

namespace MealApp.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    [NonAction]
    public new OkObjectResult Ok(object? value)
    {
        return base.Ok(CreateSuccessResponse(value, StatusCodes.Status200OK));
    }

    [NonAction]
    public new CreatedAtActionResult CreatedAtAction(string? actionName, object? routeValues, object? value)
    {
        return base.CreatedAtAction(
            actionName,
            routeValues,
            CreateSuccessResponse(value, StatusCodes.Status201Created));
    }

    [NonAction]
    public new BadRequestObjectResult BadRequest(object? error)
    {
        return base.BadRequest(CreateErrorResponse(error, StatusCodes.Status400BadRequest));
    }

    [NonAction]
    public new NotFoundObjectResult NotFound(object? error)
    {
        return base.NotFound(CreateErrorResponse(error, StatusCodes.Status404NotFound));
    }

    [NonAction]
    public new UnauthorizedObjectResult Unauthorized()
    {
        return base.Unauthorized(CreateErrorResponse("Unauthorized.", StatusCodes.Status401Unauthorized));
    }

    [NonAction]
    public new UnauthorizedObjectResult Unauthorized(object? error)
    {
        return base.Unauthorized(CreateErrorResponse(error, StatusCodes.Status401Unauthorized));
    }

    /// <summary>An error response in the standard ApiResponse shape, for any status code.</summary>
    [NonAction]
    public ObjectResult ApiError(int statusCode, params string[] messages)
    {
        return StatusCode(statusCode, new ApiResponse
        {
            IsSuccess = false,
            StatusCode = statusCode,
            ErrorMessages = messages.Length > 0 ? messages.ToList() : ["An error occurred."]
        });
    }

    /// <summary>Turns a service outcome into 200, 400, 404 or 409 with the standard ApiResponse.</summary>
    [NonAction]
    public IActionResult FromResult<T>(ServiceResult<T> result)
    {
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Value),
            _ => FailureFrom(result)
        };
    }

    /// <summary>Like FromResult, but answers 201 Created with a link to the new item.</summary>
    [NonAction]
    public IActionResult CreatedFromResult<T>(ServiceResult<T> result, string actionName, Func<T, object> routeValues)
    {
        return result.Status == ServiceStatus.Ok
            ? CreatedAtAction(actionName, routeValues(result.Value!), result.Value)
            : FailureFrom(result);
    }

    private IActionResult FailureFrom<T>(ServiceResult<T> result)
    {
        var message = result.Error ?? "An error occurred.";

        return result.Status switch
        {
            ServiceStatus.NotFound => NotFound(message),
            ServiceStatus.Invalid => BadRequest(message),
            ServiceStatus.Conflict => StatusCode(StatusCodes.Status409Conflict, new ApiResponse
            {
                IsSuccess = false,
                StatusCode = StatusCodes.Status409Conflict,
                Result = result.Value,
                ErrorMessages = [message]
            }),
            _ => throw new InvalidOperationException("Only failed results have an error response.")
        };
    }

    private static ApiResponse CreateSuccessResponse(object? result, int statusCode)
    {
        return new ApiResponse
        {
            IsSuccess = true,
            Result = result,
            StatusCode = statusCode
        };
    }

    private static ApiResponse CreateErrorResponse(object? error, int statusCode)
    {
        return new ApiResponse
        {
            IsSuccess = false,
            ErrorMessages = ExtractErrorMessages(error),
            StatusCode = statusCode
        };
    }

    private static List<string> ExtractErrorMessages(object? error)
    {
        if (error is null)
        {
            return ["An error occurred."];
        }

        if (error is string message)
        {
            return [message];
        }

        var errorType = error.GetType();
        var messageProperty = errorType.GetProperty("Message");
        var errorsProperty = errorType.GetProperty("Errors");
        var messages = new List<string>();

        if (messageProperty?.GetValue(error) is string propertyMessage)
        {
            messages.Add(propertyMessage);
        }

        if (errorsProperty?.GetValue(error) is IEnumerable<string> errors)
        {
            messages.AddRange(errors);
        }

        return messages.Count > 0 ? messages : ["An error occurred."];
    }
}
