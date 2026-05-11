# Server startup script for Database Migration API
# Ensures Python environment is properly configured before starting the server

$PYTHON_PATH = "C:\Program Files\Python314\python.exe"

if (-Not (Test-Path $PYTHON_PATH)) {
    Write-Error "Python not found at $PYTHON_PATH"
    exit 1
}

# Check required dependencies
$requiredModules = @("pyodbc", "fastapi", "uvicorn")
foreach ($module in $requiredModules) {
    $result = & $PYTHON_PATH -c "import $module" 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Required Python module '$module' is not installed. Run: pip install $module"
        exit 1
    }
}

# Start the server
& $PYTHON_PATH server.py

if ($LASTEXITCODE -ne 0) {
    Write-Error "Server failed to start with exit code: $LASTEXITCODE"
    exit $LASTEXITCODE
}