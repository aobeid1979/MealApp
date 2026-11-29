namespace MealApp.Services;

public enum ServiceStatus
{
    Ok,
    /// <summary>The thing asked for does not exist (HTTP 404).</summary>
    NotFound,
    /// <summary>The request breaks a rule, for example a duplicate name (HTTP 400).</summary>
    Invalid,
    /// <summary>The request clashes with the current state, for example an item still in use (HTTP 409).</summary>
    Conflict
}

/// <summary>
/// The outcome of a business operation, without any HTTP details.
/// Controllers turn it into the standard ApiResponse with ApiControllerBase.FromResult.
/// </summary>
public sealed class ServiceResult<T>
{
    private ServiceResult(ServiceStatus status, T? value, string? error)
    {
        Status = status;
        Value = value;
        Error = error;
    }

    public ServiceStatus Status { get; }
    public T? Value { get; }
    public string? Error { get; }
    public bool IsSuccess => Status == ServiceStatus.Ok;

    public static ServiceResult<T> Success(T value) => new(ServiceStatus.Ok, value, null);
    public static ServiceResult<T> NotFound(string error) => new(ServiceStatus.NotFound, default, error);
    public static ServiceResult<T> Invalid(string error) => new(ServiceStatus.Invalid, default, error);
    public static ServiceResult<T> Conflict(string error, T? details = default) => new(ServiceStatus.Conflict, details, error);

    /// <summary>The same failure for another result type (only for failed results).</summary>
    public ServiceResult<TOther> As<TOther>() => Status == ServiceStatus.Ok
        ? throw new InvalidOperationException("A successful result cannot be converted.")
        : new ServiceResult<TOther>(Status, default, Error);
}

/// <summary>A plain confirmation, for example "Recipe deleted successfully." Serialized as { "message": ... }.</summary>
public sealed record ApiMessage(string Message);
