param (
    [Parameter(Mandatory=$true)]
    [string]$Path
)

try {
    $absPath = [System.IO.Path]::GetFullPath($Path)

    # Check if Excel is already running
    $xl = $null
    try {
        $xl = [System.Runtime.InteropServices.Marshal]::GetActiveObject("Excel.Application")
    } catch {
        $xl = New-Object -ComObject Excel.Application
    }

    $xl.UserControl = $true
    $xl.Visible = $true
    
    # Check if workbook is already open
    $found = $null
    foreach ($wb in $xl.Workbooks) {
        if ($wb.FullName -eq $absPath) {
            $found = $wb
            break
        }
    }
    
    if (-not $found) {
        $found = $xl.Workbooks.Open($absPath)
    }
    
    $found.Activate()
    
    # Bring Excel to foreground
    try {
        $wsh = New-Object -ComObject WScript.Shell
        $wsh.AppActivate($xl.Caption)
    } catch {}

    Write-Host "SUCCESS: Opened $absPath"
} catch {
    Write-Error $_
}
