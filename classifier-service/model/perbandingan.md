| Vektor teks | Model | Parameter | F1 kategori (val) | F1 satuan (val) |
|---|---|---|---|---|
| char+word | LogReg | 100 | 0.989 | 0.915 |
| char+word | LinearSVC | 3 | 0.983 | 0.913 |
| char 2-4 | LogReg | 10 | 0.976 | 0.918 |
| char+word | LogReg (seimbang) | 10 | 0.991 | 0.903 |
| char 2-4 | LinearSVC | 1 | 0.967 | 0.912 |
| char 2-4 | LogReg (seimbang) | 10 | 0.969 | 0.905 |
| word 1-2 | LogReg | 100 | 0.973 | 0.897 |
| word 1-2 | LinearSVC | 1 | 0.978 | 0.887 |
| word 1-2 | LogReg (seimbang) | 10 | 0.978 | 0.875 |
| char+word | ComplementNB | 0.3 | 0.953 | 0.852 |
| word 1-2 | ComplementNB | 0.03 | 0.949 | 0.779 |
| char 2-4 | ComplementNB | 0.3 | 0.894 | 0.803 |
