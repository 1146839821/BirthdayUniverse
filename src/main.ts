import './styles/main.css';
import { StoryDirector } from './app/StoryDirector';
import { AssetManager, loadContent } from './core/AssetManager';

void loadContent().then((content) => {
  document.title = content.siteTitle;
  let director = new StoryDirector(content);
  document.documentElement.dataset.ready = 'true';
  if (import.meta.env.DEV) {
    void import('./ui/LocalAlbumPicker').then(({ mountLocalAlbumPicker }) => {
      mountLocalAlbumPicker(content, (photos, urls) => {
        director.dispose();
        director = new StoryDirector({
          ...content, photos, heroPortraitId: null,
          portraitPhoto: content.portraitPhoto ?? content.photos.find((photo) => photo.id === content.heroPortraitId) ?? null,
          features: { ...content.features, hiddenMemoryPhotoId: null },
        }, new AssetManager(urls));
      });
    });
  }
});
