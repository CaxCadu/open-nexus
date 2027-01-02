import AppKit

final class Janela: NSObject, NSWindowDelegate, NSApplicationDelegate {
    let janela: NSWindow
    let saida = FileHandle.standardOutput
    let nomes = ["Salvar", "Enviar", "Cancelar", "Abrir", "Fechar aba", "Copiar", "Colar", "Buscar", "Proximo", "Anterior", "Responder", "Imprimir"]

    override init() {
        janela = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 640, height: 420),
            styleMask: [.titled, .closable],
            backing: .buffered,
            defer: false
        )
        super.init()
        janela.title = "open-nexus: janela de teste"
        janela.level = .floating
        janela.isReleasedWhenClosed = false
        janela.delegate = self
        janela.center()

        let conteudo = NSView(frame: NSRect(x: 0, y: 0, width: 640, height: 420))
        for (indice, nome) in nomes.enumerated() {
            let botao = NSButton(title: nome, target: self, action: #selector(clicou(_:)))
            botao.frame = NSRect(x: 20 + 200 * (indice % 3), y: 280 - 70 * (indice / 3), width: 180, height: 50)
            botao.bezelStyle = .rounded
            conteudo.addSubview(botao)
        }

        let senha = NSSecureTextField(frame: NSRect(x: 20, y: 60, width: 380, height: 30))
        senha.stringValue = "senha-falsa"
        senha.setAccessibilityLabel("Campo secreto")
        conteudo.addSubview(senha)
        janela.contentView = conteudo
    }

    @objc func clicou(_ remetente: NSButton) {
        let linha = "clique \(remetente.title)\n"
        saida.write(linha.data(using: .utf8)!)
        try? saida.synchronize()
    }

    func windowWillClose(_ notificacao: Notification) {
        NSApp.terminate(nil)
    }
}

let aplicativo = NSApplication.shared
aplicativo.setActivationPolicy(.accessory)
let janela = Janela()
aplicativo.delegate = janela
janela.janela.makeKeyAndOrderFront(nil)
janela.janela.orderFrontRegardless()
aplicativo.activate(ignoringOtherApps: true)
let linha = "aberta \(ProcessInfo.processInfo.processIdentifier)\n"
FileHandle.standardOutput.write(linha.data(using: .utf8)!)
try? FileHandle.standardOutput.synchronize()
aplicativo.run()
