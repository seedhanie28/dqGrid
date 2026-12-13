<?php
/**
 * dqGrid PHP Bridge (100% compatible with Native PHP, Laravel, and CodeIgniter 3/4)
 *
 * Usage (PHPExcel-style):
 *   $dq = new \dqGrid\dqGrid([
 *       'assetPath' => '/vendor/dqgrid',
 *       'theme' => 'fluent',
 *       'colorScheme' => 'fluent-blue',
 *   ]);
 *   $config = [
 *       'height' => 450,
 *       'groupable' => true,
 *       'export' => ['enabled' => true, 'defaultFormat' => 'excel', 'formats' => ['excel', 'csv', 'json']],
 *   ];
 *   echo $dq->view($data, $config);
 */

namespace dqGrid;

class dqGrid
{
    /** @var array */
    protected $defaults = [
        'assetPath' => '/vendor/dqgrid',
        'includeAssets' => true,
        'includeJquery' => false,
        'autoJquery' => true,
        'jqueryCdn' => 'https://code.jquery.com/jquery-3.7.1.min.js',
        'theme' => 'fluent',
        'colorScheme' => 'fluent-blue',
        'height' => 440,
        'searchMode' => 'none',
        'columnFilter' => 'popover',
        'headerMenu' => true,
        'autoColumns' => true,
    ];

    /** @var bool */
    protected static $assetsPrinted = false;

    /** @var array */
    protected $fluentData = [];

    /** @var array */
    protected $fluentConfig = [];

    public function __construct(array $options = [])
    {
        $this->defaults = array_merge($this->defaults, $options);
    }

    /**
     * KoolReport-style fluent entry: dqGrid::report($rows)->theme('fluent', 'teal')->...->render()
     */
    public static function report(array $data, array $options = []): self
    {
        $inst = new self($options);
        $inst->fluentData = $data;
        return $inst;
    }

    public function theme(string $theme = 'fluent', string $colorScheme = 'fluent-blue'): self
    {
        $this->fluentConfig['theme'] = $theme;
        $this->fluentConfig['colorScheme'] = $colorScheme;
        return $this;
    }

    public function groupBy($fields, bool $subtotal = true, string $subtotalMode = 'group'): self
    {
        $this->fluentConfig['groupable'] = true;
        $this->fluentConfig['groupBy'] = is_array($fields) ? $fields : [$fields];
        $this->fluentConfig['groupSubtotal'] = $subtotal;
        $this->fluentConfig['subtotalMode'] = $subtotalMode;
        return $this;
    }

    public function total(bool $enabled = true): self
    {
        $this->fluentConfig['footerSummary'] = $enabled;
        return $this;
    }

    public function pivot(array $rows = [], array $cols = [], array $values = [], bool $active = false): self
    {
        $this->fluentConfig['pivot'] = [
            'enabled' => true,
            'active' => $active,
            'rows' => $rows,
            'cols' => $cols,
            'values' => $values,
        ];
        return $this;
    }

    public function export(array $formats = ['excel', 'csv', 'json'], string $fileName = 'dqgrid-report', string $sheetName = 'Report'): self
    {
        $this->fluentConfig['export'] = [
            'enabled' => true,
            'defaultFormat' => $formats[0] ?? 'excel',
            'formats' => $formats,
            'fileName' => $fileName,
            'sheetName' => $sheetName,
        ];
        return $this;
    }

    public function columns(array $columns): self
    {
        $this->fluentConfig['columns'] = $columns;
        return $this;
    }

    /**
     * Render dqGrid HTML container + JS initialization.
     * Compatible with echo, Laravel Blade {!! $dq->view($data, $config) !!}, and CodeIgniter views.
     *
     * @param array $data   Array of associative arrays / objects
     * @param array $config dqGrid JS configuration options
     * @return string
     */
    public function view(array $data, array $config = []): string
    {
        $merged = array_merge($this->defaults, $config);

        $assetPath = rtrim((string) ($merged['assetPath'] ?? '/vendor/dqgrid'), '/');
        $includeAssets = !empty($merged['includeAssets']);
        $includeJquery = !empty($merged['includeJquery']);
        $autoJquery = !empty($merged['autoJquery']);
        $jqueryCdn = (string) ($merged['jqueryCdn'] ?? 'https://code.jquery.com/jquery-3.7.1.min.js');
        $gridId = (string) ($merged['id'] ?? ('dqgrid_' . substr(md5(uniqid('', true)), 0, 8)));

        // Strip PHP-only keys before serializing JS config
        unset(
            $merged['id'],
            $merged['assetPath'],
            $merged['includeAssets'],
            $merged['includeJquery'],
            $merged['autoJquery'],
            $merged['jqueryCdn']
        );

        $merged['data'] = array_values($data);

        $jsonFlags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES |
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT;
        if (defined('JSON_INVALID_UTF8_SUBSTITUTE')) {
            $jsonFlags |= JSON_INVALID_UTF8_SUBSTITUTE;
        }
        $configJson = json_encode($merged, $jsonFlags);
        if ($configJson === false) {
            $configJson = '{}';
        }
        $gridIdJson = json_encode($gridId, $jsonFlags);
        if ($gridIdJson === false) {
            $gridIdJson = '"dqgrid"';
        }

        $safeId = htmlspecialchars($gridId, ENT_QUOTES, 'UTF-8');
        $out = '';
        if ($includeAssets && !self::$assetsPrinted) {
            self::$assetsPrinted = true;
            $out .= '<link rel="stylesheet" href="' . htmlspecialchars($assetPath . '/dqgrid.css', ENT_QUOTES, 'UTF-8') . '">' . "\n";
            if ($includeJquery) {
                $out .= '<script src="' . htmlspecialchars($jqueryCdn, ENT_QUOTES, 'UTF-8') . '"></script>' . "\n";
                $out .= '<script src="' . htmlspecialchars($assetPath . '/dqgrid.js', ENT_QUOTES, 'UTF-8') . '"></script>' . "\n";
            } elseif ($autoJquery) {
                $jsUrl = json_encode($assetPath . '/dqgrid.js', $jsonFlags);
                $jqUrl = json_encode($jqueryCdn, $jsonFlags);
                if ($jsUrl === false) {
                    $jsUrl = '"/vendor/dqgrid/dqgrid.js"';
                }
                if ($jqUrl === false) {
                    $jqUrl = '"https://code.jquery.com/jquery-3.7.1.min.js"';
                }
                $out .= '<div id="' . $safeId . '"></div>' . "\n";
                $out .= "<script>\n(function(w){\n";
                $out .= "  function ls(u,cb){var s=document.createElement('script');s.src=u;s.onload=cb;document.head.appendChild(s);}\n";
                $out .= "  function boot(){ if(w.jQuery && w.jQuery.fn && w.jQuery.fn.dqGrid){ w.jQuery(function(\$){ \$(document.getElementById(" . $gridIdJson . ")).dqGrid(" . $configJson . "); }); } else { ls(" . $jsUrl . ", function(){ w.jQuery(function(\$){ \$(document.getElementById(" . $gridIdJson . ")).dqGrid(" . $configJson . "); }); }); } }\n";
                $out .= "  if (w.jQuery) boot(); else ls(" . $jqUrl . ", boot);\n})(window);\n</script>\n";
                return $out;
            } else {
                $out .= '<script src="' . htmlspecialchars($assetPath . '/dqgrid.js', ENT_QUOTES, 'UTF-8') . '"></script>' . "\n";
            }
        }

        $out .= '<div id="' . $safeId . '"></div>' . "\n";
        $out .= "<script>\n(function(\$) {\n  \$(function() {\n    \$(document.getElementById(" . $gridIdJson . ")).dqGrid(" . $configJson . ");\n  });\n})(jQuery);\n</script>\n";

        return $out;
    }

    /**
     * Alias for view() — also works at the end of fluent chains: ->render()
     */
    public function render(?array $data = null, array $config = []): string
    {
        return $this->view($data ?? $this->fluentData, array_merge($this->fluentConfig, $config));
    }
}
