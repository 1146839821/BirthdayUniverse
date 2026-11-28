import './styles/main.css';
import { StoryDirector } from './app/StoryDirector';
import { loadContent } from './core/AssetManager';

void loadContent().then((content) => {
  document.title = content.siteTitle;
  new StoryDirector(content);
  document.documentElement.dataset.ready = 'true';
});
