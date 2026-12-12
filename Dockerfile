FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY LibHubApi/LibHubApi/LibHubApi.csproj LibHubApi/LibHubApi/
RUN dotnet restore LibHubApi/LibHubApi/LibHubApi.csproj

COPY LibHubApi/LibHubApi/ LibHubApi/LibHubApi/
RUN dotnet publish LibHubApi/LibHubApi/LibHubApi.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .
COPY LibHub/ ./LibHub/

EXPOSE 8080
ENTRYPOINT ["dotnet", "LibHubApi.dll"]