from PIL import Image

src = Image.open('src/img/icon_512.png').convert('RGBA')
art = src.crop(src.getchannel('A').getbbox())
k = 96 / max(art.size)
art = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
out = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
out.paste(art, ((128 - art.width) // 2, (128 - art.height) // 2), art)
out.save('store/icon-128.png')
print(art.size, out.getchannel('A').getbbox())
