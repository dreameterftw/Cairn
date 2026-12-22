# Reads the sentences aloud with the Indian English voices built into Windows. Nothing is sent online.
param([string]$List, [string]$Out)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-Operation($Operation, $Type) {
  $task = $asTask.MakeGenericMethod($Type).Invoke($null, @($Operation)); $task.Wait(); $task.Result
}
$voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -eq 'en-IN' }
$rows = Get-Content -Raw -Encoding utf8 $List | ConvertFrom-Json
foreach ($voice in $voices) {
  $speaker = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
  $speaker.Voice = $voice
  $name = $voice.DisplayName.Split(' ')[1].ToLower()
  foreach ($row in $rows) {
    $stream = Wait-Operation ($speaker.SynthesizeTextToStreamAsync($row.spoken)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    [void](Wait-Operation ($reader.LoadAsync([uint32]$stream.Size)) ([uint32]))
    $bytes = New-Object byte[] ([int]$stream.Size)
    $reader.ReadBytes($bytes)
    [IO.File]::WriteAllBytes((Join-Path $Out "$($row.id)-$name.wav"), $bytes)
  }
}
