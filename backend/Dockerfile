FROM mcr.microsoft.com/dotnet/sdk:10.0.404 AS build
WORKDIR /src

COPY MealApp.csproj packages.lock.json ./
RUN dotnet restore ./MealApp.csproj --locked-mode

COPY . ./
RUN dotnet publish ./MealApp.csproj -c Release --no-restore -o /app/publish /p:UseAppHost=false

FROM build AS migrations
RUN dotnet tool install dotnet-ef --version 10.0.15 --tool-path /tools
ENTRYPOINT ["/tools/dotnet-ef", "database", "update", "--project", "/src/MealApp.csproj", "--configuration", "Release", "--no-build"]

FROM mcr.microsoft.com/dotnet/aspnet:10.0.15 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://0.0.0.0:10000
EXPOSE 10000

COPY --from=build /app/publish ./
USER $APP_UID
ENTRYPOINT ["dotnet", "MealApp.dll"]
