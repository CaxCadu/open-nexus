# Gera os comandos com a voz pt-BR do Windows e anota quando cada palavra começa.
param([Parameter(Mandatory)][string]$Comandos, [Parameter(Mandatory)][string]$Saida)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @'
using System.Collections.Generic;
using System.Speech.AudioFormat;
using System.Speech.Synthesis;
public static class Fala {
  public static double[] Gravar(string texto, string arquivo) {
    var inicios = new List<double>();
    using (var voz = new SpeechSynthesizer()) {
      voz.SelectVoiceByHints(VoiceGender.NotSet, VoiceAge.NotSet, 0, new System.Globalization.CultureInfo("pt-BR"));
      if (voz.Voice.Culture.Name != "pt-BR") throw new System.Exception("O Windows nao tem voz pt-BR instalada.");
      voz.SetOutputToWaveFile(arquivo, new SpeechAudioFormatInfo(16000, AudioBitsPerSample.Sixteen, AudioChannel.Mono));
      voz.SpeakProgress += (s, e) => inicios.Add(e.AudioPosition.TotalMilliseconds);
      voz.Speak(texto);
    }
    return inicios.ToArray();
  }
}
'@
$frases = Get-Content -Raw -Encoding UTF8 $Comandos | ConvertFrom-Json
$lista = @()
for ($i = 0; $i -lt $frases.Count; $i++) {
  $nome = '{0:d2}.wav' -f $i
  $lista += [pscustomobject]@{ arquivo = $nome; texto = $frases[$i]; inicios = [Fala]::Gravar($frases[$i], (Join-Path $Saida $nome)) }
}
[System.IO.File]::WriteAllText((Join-Path $Saida 'lista.json'), (ConvertTo-Json $lista -Depth 4))
