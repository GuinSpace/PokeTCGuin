#!/usr/bin/env python3
"""Gera shell/Jogo.ico a partir da Pokébola do logo aprovado.

A geometria e as cores são as do grupo da Pokébola em
jogo/img/logo-poketcguin.svg (círculo r=58, traço 9, centro
r=20/r=8), recortada e ampliada para preencher o ícone com uma
margem pequena. O .ico leva entradas PNG com transparência nos
tamanhos que o Windows usa (16 a 256).
"""

import io
import struct
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "shell" / "Jogo.ico"
TAMANHOS = [16, 20, 24, 32, 40, 48, 64, 128, 256]

AZUL_ESCURO = (11, 42, 107, 255)    # #0B2A6B
VERMELHO = (227, 53, 43, 255)       # #E3352B
AZUL = (21, 87, 214, 255)           # #1557D6
BRANCO = (255, 255, 255, 255)


def desenhar(lado=4096):
    """Pokébola do logo em alta resolução, fundo transparente."""
    img = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Grupo do logo: caixa de 125 (diâmetro externo com o traço).
    # No ícone ele ocupa 92% do lado, centrado.
    escala = lado * 0.92 / 125.0
    centro = lado / 2.0

    def cx(v):  # coordenada do logo (centro em 80) -> imagem
        return centro + (v - 80) * escala

    def caixa(centro_logo, raio):
        return [cx(centro_logo - raio), cx(centro_logo - raio),
                cx(centro_logo + raio), cx(centro_logo + raio)]

    # Traço de 9 centrado no raio: fora 62,5, dentro 53,5.
    d.ellipse(caixa(80, 62.5), fill=AZUL_ESCURO)
    d.ellipse(caixa(80, 53.5), fill=BRANCO)
    # Metade de cima vermelha até o raio 58, como no SVG.
    d.pieslice(caixa(80, 58), start=180, end=360, fill=VERMELHO)
    # Faixa do meio.
    d.rectangle([cx(22), cx(74), cx(138), cx(86)], fill=AZUL_ESCURO)
    # Botão central: contorno 24,5/15,5 e miolo azul r=8.
    d.ellipse(caixa(80, 24.5), fill=AZUL_ESCURO)
    d.ellipse(caixa(80, 15.5), fill=BRANCO)
    d.ellipse(caixa(80, 8), fill=AZUL)
    return img


def montar_ico(base):
    entradas = []
    for tamanho in TAMANHOS:
        icone = base.resize((tamanho, tamanho), Image.LANCZOS)
        buf = io.BytesIO()
        icone.save(buf, format="PNG", optimize=True)
        entradas.append((tamanho, buf.getvalue()))
    cabecalho = struct.pack("<HHH", 0, 1, len(entradas))
    deslocamento = 6 + 16 * len(entradas)
    diretorio = b""
    dados = b""
    for tamanho, png in entradas:
        diretorio += struct.pack(
            "<BBBBHHII",
            0 if tamanho == 256 else tamanho,
            0 if tamanho == 256 else tamanho,
            0, 0, 1, 32, len(png), deslocamento)
        dados += png
        deslocamento += len(png)
    return cabecalho + diretorio + dados


def main():
    ico = montar_ico(desenhar())
    SAIDA.write_bytes(ico)
    print(f"{SAIDA} ({len(ico)} bytes, tamanhos {TAMANHOS})")


if __name__ == "__main__":
    main()
