#!/usr/bin/env python3
"""Importa os ícones "Menu Icon" do Pokémon Champions da PokéAPI.

Fonte: repositório oficial de sprites da PokéAPI
  https://github.com/PokeAPI/sprites
  sprites/pokemon/versions/generation-ix/champions/icons/{id}.png
(expõe também em https://pokeapi.co/api/v2/pokemon/{id} ->
 sprites.versions.generation-ix.champions.icons.front_default)

Os sprites vêm num canvas 128x128 com o Pokémon deslocado e uma sombra
fraca encostando nas bordas. Aqui cada ícone é aparado (trim) pela caixa
de pixels com alfa > 16, ignorando a sombra, e salvo já recortado em
jogo/img/moeda-icones/{id}.png para o jogo funcionar offline. A lista
(id + nome) vai para jogo/data/moeda-pokemon.json.
"""
import hashlib
import io
import json
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT_DIR = os.path.join(ROOT, "jogo", "img", "moeda-icones")
LIST_PATH = os.path.join(ROOT, "jogo", "data", "moeda-pokemon.json")
CONTENTS = ("https://api.github.com/repos/PokeAPI/sprites/contents/"
            "sprites/pokemon/versions/generation-ix/champions/icons"
            "?per_page=1000")
RAW = ("https://raw.githubusercontent.com/PokeAPI/sprites/master/"
       "sprites/pokemon/versions/generation-ix/champions/icons/{}.png")


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "pokemon-tcg-pessoal"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def nome_bonito(slug):
    partes = slug.split("-")
    return " ".join(p.capitalize() for p in partes)


def baixar_e_aparar(pid):
    req = urllib.request.Request(RAW.format(pid),
                                 headers={"User-Agent": "pokemon-tcg-pessoal"})
    with urllib.request.urlopen(req, timeout=60) as r:
        img = Image.open(io.BytesIO(r.read())).convert("RGBA")
    alfa = img.getchannel("A").point(lambda v: 255 if v > 16 else 0)
    caixa = alfa.getbbox()
    if caixa:
        img = img.crop(caixa)
    # Paleta de 256 cores: ~1,5 MB no total em vez de ~5 MB, sem perda
    # visível num ícone desse tamanho.
    buf = io.BytesIO()
    img.quantize(colors=256, method=Image.FASTOCTREE).save(
        buf, format="PNG", optimize=True)
    dados_png = buf.getvalue()
    with open(os.path.join(OUT_DIR, f"{pid}.png"), "wb") as f:
        f.write(dados_png)
    return pid, hashlib.sha256(dados_png).hexdigest()


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    arquivos = get_json(CONTENTS)
    # Só os ícones por id numérico; variantes com sufixo de forma
    # (ex.: 666-marine.png) e a pasta shiny ficam fora.
    ids = sorted(int(a["name"][:-4]) for a in arquivos
                 if a["name"].endswith(".png") and a["name"][:-4].isdigit())
    # Nomes (slug) de todos os Pokémon/formas da PokéAPI.
    lista = get_json("https://pokeapi.co/api/v2/pokemon?limit=100000")
    nomes = {}
    for item in lista["results"]:
        pid = int(item["url"].rstrip("/").split("/")[-1])
        nomes[pid] = nome_bonito(item["name"])
    with ThreadPoolExecutor(max_workers=12) as pool:
        baixados = list(pool.map(baixar_e_aparar, ids))
    # Sprite repetido fora (variação cujo Menu Icon não muda, ex.:
    # Mega Meowstic/Tatsugiri): uma entrada por imagem distinta,
    # mantendo o menor id; o arquivo repetido é apagado.
    hashes_vistos = set()
    mantidos = []
    for pid, hash_png in sorted(baixados):
        if hash_png in hashes_vistos:
            os.remove(os.path.join(OUT_DIR, f"{pid}.png"))
            continue
        hashes_vistos.add(hash_png)
        mantidos.append(pid)
    ids = mantidos
    dados = [{"id": pid, "nome": nomes.get(pid, f"Pokémon {pid}")} for pid in ids]
    with open(LIST_PATH, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
    total = sum(os.path.getsize(os.path.join(OUT_DIR, f"{pid}.png"))
                for pid in ids)
    print(f"{len(ids)} ícones aparados, {total/1024:.0f} KB no total")


if __name__ == "__main__":
    main()
