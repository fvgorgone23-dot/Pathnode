# Herramientas de prueba de teclado para Orca (2026-11-17).
# Lee el foco para orientar la prueba; solo Tab, teclas y escritura operan la interfaz.
# Carga con dot-source y usa Find-KeyboardControl, Send-KeyboardKey y Write-KeyboardText.
$script:KeyboardPage = '41bfb89f-e200-4726-b4ed-d4e40eaf817a'
$script:KeyboardTrace = [System.Collections.Generic.List[object]]::new()
function Read-KeyboardState {
    $expression = "JSON.stringify({screen:JSON.parse(sessionStorage.pn_estado).screen,tag:document.activeElement.tagName,action:document.activeElement.dataset.a,value:document.activeElement.dataset.v,name:document.activeElement.name,text:document.activeElement.textContent,modal:!!document.querySelector('.sheet')})"
    $response = orca eval --page $script:KeyboardPage --expression $expression --json | ConvertFrom-Json
    if (-not $response.ok) { throw ($response.error | ConvertTo-Json -Compress) }
    return ($response.result.result | ConvertFrom-Json)
}
function Send-KeyboardKey([string]$Key) {
    $response = orca keypress --page $script:KeyboardPage --key $Key --json | ConvertFrom-Json
    if (-not $response.ok) { throw ($response.error | ConvertTo-Json -Compress) }
}
function Find-KeyboardControl([string]$Selector) {
    for ($keyboardStep = 0; $keyboardStep -lt 70; $keyboardStep++) {
        $encodedSelector = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Selector))
        $expression = "document.activeElement.matches(atob('$encodedSelector'))"
        $response = orca eval --page $script:KeyboardPage --expression $expression --json | ConvertFrom-Json
        if (-not $response.ok) { throw ($response.error | ConvertTo-Json -Compress) }
        if ($response.result.result -eq 'true' -or $response.result.result -eq $true) {
            $state = Read-KeyboardState
            $script:KeyboardTrace.Add($state)
            return
        }
        Send-KeyboardKey 'Tab'
    }
    throw "No se alcanzó con Tab: $Selector"
}
function Write-KeyboardText([string]$Text) {
    $response = orca type --page $script:KeyboardPage --input $Text --json | ConvertFrom-Json
    if (-not $response.ok) { throw ($response.error | ConvertTo-Json -Compress) }
}
