# Janela com botões conhecidos. Escreve na saída quando abre e a cada clique recebido.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$j = New-Object System.Windows.Forms.Form -Property @{ Text = 'open-nexus: janela de teste'; Width = 640; Height = 420; TopMost = $true; StartPosition = 'CenterScreen' }
$saida = [Console]::Out
$nomes = 'Salvar', 'Enviar', 'Cancelar', 'Abrir', 'Fechar aba', 'Copiar', 'Colar', 'Buscar', 'Proximo', 'Anterior', 'Responder', 'Imprimir'
for ($i = 0; $i -lt $nomes.Count; $i++) {
  $b = New-Object System.Windows.Forms.Button -Property @{ Text = $nomes[$i]; Left = 20 + 200 * ($i % 3); Top = 20 + 70 * [math]::Floor($i / 3); Width = 180; Height = 50 }
  $b.Add_Click({ $saida.WriteLine("clique " + $this.Text); $saida.Flush() })
  $j.Controls.Add($b)
}
$senha = New-Object System.Windows.Forms.TextBox -Property @{ Left = 20; Top = 310; Width = 380; UseSystemPasswordChar = $true; Text = 'senha-falsa'; AccessibleName = 'Campo secreto' }
$j.Controls.Add($senha)
$j.Add_Shown({ $j.Activate(); $saida.WriteLine("aberta " + $j.Handle.ToInt64()); $saida.Flush() })
[void]$j.ShowDialog()
