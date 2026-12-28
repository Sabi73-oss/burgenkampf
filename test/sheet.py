from PIL import Image
import sys
ims=[Image.open(f'test/{i}.png').convert('RGB').resize((844,390)) for i in sys.argv[1:]]
w=Image.new('RGB',(1698,400*((len(ims)+1)//2)),'white')
for n,i in enumerate(ims): w.paste(i,((n%2)*854,(n//2)*400))
w.save('test/m.png')
