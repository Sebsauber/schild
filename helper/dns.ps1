param([string]$Browser = 'Google\Chrome')

$key = "HKCU:\Software\Policies\$Browser"
$in = [Console]::OpenStandardInput()
$len = [byte[]]::new(4)
if ($in.Read($len, 0, 4) -ne 4) { exit }
$buf = [byte[]]::new([BitConverter]::ToInt32($len, 0))
$got = 0
while ($got -lt $buf.Length) { $got += $in.Read($buf, $got, $buf.Length - $got) }
$m = [Text.Encoding]::UTF8.GetString($buf) | ConvertFrom-Json

if ($m.url) {
  if (-not (Test-Path $key)) { New-Item $key -Force | Out-Null }
  Set-ItemProperty $key DnsOverHttpsMode automatic
  Set-ItemProperty $key DnsOverHttpsTemplates $m.url
} elseif ($null -ne $m.url) {
  Remove-ItemProperty $key DnsOverHttpsMode, DnsOverHttpsTemplates -ErrorAction Ignore
}

$out = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -Compress @{ url = (Get-ItemProperty $key -ErrorAction Ignore).DnsOverHttpsTemplates }))
$o = [Console]::OpenStandardOutput()
$o.Write([BitConverter]::GetBytes($out.Length), 0, 4)
$o.Write($out, 0, $out.Length)
