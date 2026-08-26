import fs from 'node:fs';
import path from 'node:path';

export class ArtifactService {
  constructor(page) {
    this.page = page;

    this.directory =
      path.resolve('artifacts');
  }

  ensureDirectory() {
    fs.mkdirSync(
      this.directory,
      {
        recursive: true
      }
    );
  }

  async captureSuccess() {
    this.ensureDirectory();

    await this.page.screenshot({
      path: path.join(
        this.directory,
        'challenge-result.png'
      ),

      fullPage: true
    });
  }

  async captureFailure() {
    this.ensureDirectory();

    await this.page
      .screenshot({
        path: path.join(
          this.directory,
          'challenge-error.png'
        ),

        fullPage: true
      })
      .catch(() => {});
  }
}