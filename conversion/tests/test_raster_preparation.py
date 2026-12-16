import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'worker'))
from worker import prepare_raster

class RasterPreparationTests(unittest.TestCase):
    def test_uses_lossless_tiles_and_nearest_overviews_before_validation(self):
        with patch('worker.run_tool') as run, patch('worker.detect_categories', return_value=[]), patch('worker.tool_version', return_value='test'):
            stages = []
            run.side_effect = lambda command: stages.append(command[2])
            prepare_raster(Path('input.tif'),Path('output.tif'),
                           on_verifying=lambda: stages.append('verifying'))
        self.assertEqual(stages, ['create', 'verifying', 'validate'])
        create = run.call_args_list[0].args[0]
        self.assertIn('--blocksize',create)
        self.assertEqual(create[create.index('--blocksize')+1],'512')
        self.assertIn('--overview-resampling',create)
        self.assertEqual(create[create.index('--overview-resampling')+1],'nearest')
        self.assertEqual(create[create.index('--resampling')+1],'nearest')
        self.assertEqual(create[create.index('--cog-profile')+1],'deflate')
        self.assertEqual(run.call_args_list[1].args[0],['rio','cogeo','validate','output.tif','--strict'])

if __name__=='__main__':unittest.main()
